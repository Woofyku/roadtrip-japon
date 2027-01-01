# Fabrique les planches du relief en estampe : site/pays.jpg, site/mi.webp et site/tuiles/*.webp
# Usage : python3 tiles.py && python3 tex.py && python3 planches.py   (demande numpy, scipy, Pillow, mapbox_vector_tile)
# Chaque pixel porte : lumière (rouge), type de sol (vert : ville 0, champ 128, forêt 255), distance au rivage (bleu : 128 = bord).
import math, os, sys, json, glob, base64, io, re, subprocess, concurrent.futures as cf
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
import mapbox_vector_tile as mvt
G = nd.gaussian_filter; ICI = os.path.dirname(os.path.abspath(__file__)); os.chdir(ICI); SITE = '../site/'
X0, Y0 = 229011, 101988; LW, LH = 4333, 3299           # emprise en pixels au zoom 10, comme terrain.js
PAS, BORD, COTE = 504, 4, 512                          # tuile fine : 504 px utiles au zoom 11, 4 px de marge
LAT = math.radians(35.35); RAD = math.pi / 180
def cache(z, x, y, src):
    d = dict(dem='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png', ph='https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{}/{}/{}.jpg', vt='https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap/{}/{}/{}.pbf')[src].format(z, x, y)
    p = f'tiles/{src}{z}/{x}_{y}.' + d.rsplit('.', 1)[1]
    if not os.path.exists(p): os.makedirs(os.path.dirname(p), exist_ok=True); subprocess.run(['curl', '-sf', '--retry', '3', '-m', '40', '-o', p, d])
    return p if os.path.exists(p) else None
def tout(l):
    with cf.ThreadPoolExecutor(12) as ex: return list(ex.map(lambda a: cache(*a), l))
def mosaique(z, src, x0, y0, w, h, fond):              # image assemblée, coin en pixels du zoom z
    im = Image.new('RGB', (w, h), fond)
    for x in range(x0 // 256, (x0 + w - 1) // 256 + 1):
        for y in range(y0 // 256, (y0 + h - 1) // 256 + 1):
            p = cache(z, x, y, src)
            if p:
                try: im.paste(Image.open(p).convert('RGB'), (x * 256 - x0, y * 256 - y0))
                except Exception as e: print('illisible', p, e)
    return im
def vecteurs(z, zt, x0, y0, w, h, couches):            # calques lus au zoom zt, tracés en pixels du zoom z
    f = 256 * 2 ** (z - zt); O = {k: [] for k in couches}
    for x in range(int(x0 // f), int((x0 + w - 1) // f) + 1):
        for y in range(int(y0 // f), int((y0 + h - 1) // f) + 1):
            p = cache(zt, x, y, 'vt')
            if not p: continue
            try: d = mvt.decode(open(p, 'rb').read(), default_options={'y_coord_down': True})
            except Exception: continue
            for k in couches:
                l = d.get(k)
                if not l: continue
                e = l['extent']
                for g in l['features']:
                    t, c, P = g['geometry']['type'], g['geometry']['coordinates'], g['properties']; S = [c] if t in ('Polygon', 'LineString') else c if t.startswith('Multi') and t != 'MultiPoint' else []
                    for s in S: O[k].append((P, [[((x + a / e) * f - x0, (y + b / e) * f - y0) for a, b in r] for r in (s if 'Polygon' in t else [s])]))
    return O
def surface(L, w, h, k=2):
    im = Image.new('L', (w * k, h * k)); d = ImageDraw.Draw(im)
    for _, P in L:
        for i, r in enumerate(P):
            if len(r) > 2: d.polygon([(a * k, b * k) for a, b in r], fill=0 if i else 255)
    return np.asarray(im.resize((w, h), Image.BOX)).astype(np.float32) / 255
def traits(L, w, h, larg, k=2):
    im = Image.new('L', (w * k, h * k)); d = ImageDraw.Draw(im)
    for P, S in L: d.line([(a * k, b * k) for a, b in S[0]], fill=255, width=max(1, round(larg(P) * k)), joint='curve')
    return np.asarray(im.resize((w, h), Image.BOX)).astype(np.float32) / 255
SOL = np.array([math.sin(120 * RAD) * math.cos(36 * RAD), math.sin(36 * RAD), -math.cos(120 * RAD) * math.cos(36 * RAD)])   # soleil fixe : est-sud-est
def lumiere(H, m, zf):                                 # éclairement × ombre portée, moins les creux ; H en mètres, m mètres par pixel
    h = H * zf; gy, gx = np.gradient(h, m); n = np.sqrt(gx * gx + gy * gy + 1); nl = np.clip((-gx * SOL[0] + SOL[1] - gy * SOL[2]) / n, 0, 1)
    sh = np.ones_like(h); t = SOL[1] / math.hypot(SOL[0], SOL[2]); dx, dy = SOL[0] / math.hypot(SOL[0], SOL[2]), SOL[2] / math.hypot(SOL[0], SOL[2]); d = 1.5
    while d * m < 14000:
        r = h + d * m * t - nd.shift(h, (-dy * d, -dx * d), order=1, mode='nearest'); sh = np.minimum(sh, np.clip(.5 + r / (d * m * .05 + m * .4), 0, 1)); d *= 1.22
    ao = np.zeros_like(h)
    for a in np.arange(8) * math.pi / 4:
        hz = np.zeros_like(h)
        for d in (1, 2, 4, 8, 16, 30): hz = np.maximum(hz, (nd.shift(h, (-math.sin(a) * d, -math.cos(a) * d), order=1, mode='nearest') - h) / (d * m))
        ao += 1 - hz / np.sqrt(1 + hz * hz)
    ao = np.clip((ao / 8 - .45) / .55, 0, 1); return np.clip(nl * sh - (1 - ao) * .35, 0, 1), ao
def sol(P, H, m, eau):                                 # ville 0, champ .5, forêt 1, d'après la photo et la pente
    k = 125 / m; L = P @ [.3, .59, .11]; sat = (P.max(2) - P.min(2)) / (P.max(2) + .02); gy, gx = np.gradient(G(H, .8 * k), m); sl = np.hypot(gx, gy)
    urb = np.clip(G(((L > .34) & (sat < .34) & (sl < .05) & (H < 900) & ~eau).astype(np.float32), 1.5 * k) * 1.5 - .15, 0, 1)
    ouvert = np.clip((G(L, 1 * k) - .30) / .12, 0, 1) * np.clip((.16 - sl) / .08, 0, 1); foret = np.clip(1 - ouvert - urb * 1.2, 0, 1) * np.clip((2560 - H) / 240, 0, 1)
    return np.clip(.5 + .5 * G(foret, .5 * k) - .5 * urb, 0, 1)
def rive(eau): return np.clip(128 + G(nd.distance_transform_edt(eau) - nd.distance_transform_edt(~eau), .55) * 6, 0, 255)
def lacs(H, wa, m, mini=60):                           # eaux dormantes mises à plat
    lab, n = nd.label(wa > .5); 
    if not n: return H
    sz = np.bincount(lab.ravel()); ob = nd.find_objects(lab)
    for i, s in enumerate(ob):
        if s is None or sz[i + 1] < mini: continue
        M = lab[s] == i + 1; v = H[s][M]
        if np.percentile(v, 88) - np.percentile(v, 12) < 9: H[s][M] = np.median(v)
    return H
def gris(a): return Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8), 'L')
def grille(nom='../site/terrain.js'):                  # la grille de base, telle que la page la lit
    t = open(nom).read(); a = np.asarray(Image.open(io.BytesIO(base64.b64decode(re.search(r'base64,([^\']+)', t).group(1)))).convert('RGB')).astype(np.float32); return (a[..., 0] * 256 + a[..., 1]) / 10
def lire(A, w, h, u0=0., v0=0., u1=1., v1=1.):         # A lue comme une texture lissée, aux centres d'une grille w × h de [u0,u1]×[v0,v1]
    u = (u0 + (np.arange(w) + .5) / w * (u1 - u0)) * A.shape[1] - .5; v = (v0 + (np.arange(h) + .5) / h * (v1 - v0)) * A.shape[0] - .5
    return nd.map_coordinates(A, np.meshgrid(v, u, indexing='ij'), order=1, mode='nearest')
REL = 5.0                                              # mi.webp : 5 m par niveau ; tuiles : 2 m par niveau
def corridor():
    src = open('../site/legs.js').read(); L = json.loads(src[src.index('{'):src.rindex('}') + 1]) if '"p"' in src else None
    out = subprocess.run(['node', '-e', "const {LEGS,PLACES,VIRAGES}=require('../tests/helpers/site.js'),C=require('../site/core.js');console.log(JSON.stringify({l:[...Object.values(LEGS).filter(l=>!l.f),...Object.values(VIRAGES)].map(l=>C.decode(l.p)),p:Object.values(PLACES).map(p=>[p[1],p[2]])}))"], capture_output=True, text=True, check=True).stdout
    d = json.loads(out); return d['l'], d['p']
def px11(la, lo): n = 2 ** 11 * 256; return (lo + 180) / 360 * n - 2 * X0, (1 - math.asinh(math.tan(la * RAD)) / math.pi) / 2 * n - 2 * Y0
def utiles(marge=70):                                  # tuiles que la bande de route traverse vraiment
    legs, pl = corridor(); M = np.zeros((LH // 4 + 2, LW // 4 + 2), bool)
    im = Image.new('L', (M.shape[1], M.shape[0])); d = ImageDraw.Draw(im)
    for l in legs: d.line([(a / 8, b / 8) for a, b in (px11(*p) for p in l)], fill=255, width=2 * marge // 8)
    for p in pl: a, b = px11(*p); d.ellipse([a / 8 - marge / 8, b / 8 - marge / 8, a / 8 + marge / 8, b / 8 + marge / 8], fill=255)
    M = np.asarray(im) > 0; T = []
    for j in range(math.ceil(2 * LH / PAS)):
        for i in range(math.ceil(2 * LW / PAS)):
            if M[int(j * PAS / 8):int((j + 1) * PAS / 8) + 1, int(i * PAS / 8):int((i + 1) * PAS / 8) + 1].any(): T.append((i, j))
    return T
def pays():
    H = np.maximum(np.load('H.npy'), 0); m = 125.; mer = np.load('sea.npy')
    V = vecteurs(10, 10, X0, Y0, LW, LH, ['waterarea']); wa = surface(V['waterarea'], LW, LH); H[mer] = 0; H = lacs(H, wa * ~mer, m, 40)
    R = vecteurs(10, 8, X0, Y0, LW, LH, ['river'])['river']; rv = traits(R, LW, LH, lambda P: 1.9); eau = mer | (wa > .45) | ((rv > .42) & (H < 1500)); print('eau', eau.mean())
    P = np.asarray(mosaique(10, 'ph', X0, Y0, LW, LH, (20, 40, 70))).astype(np.float32) / 255
    l, _ = lumiere(G(H, .5), m, 2.4); t = sol(P, H, m, eau); r = rive(eau); np.savez('tiles/pays.npz', H=H.astype(np.float32), eau=eau)
    im = Image.fromarray(np.dstack([l * 255, t * 255, r]).astype(np.uint8)).resize((3072, 2339), Image.LANCZOS); im.save(SITE + 'pays.jpg', quality=76, subsampling=0, optimize=True, progressive=True)
    B = grille(); w, h = 2048, 1559; Hm = np.asarray(Image.fromarray(H.astype(np.float32)).resize((w, h), Image.BOX)); res = Hm - lire(B, w, h); print('écart', np.percentile(np.abs(res), [50, 95, 99.9]))
    gris(128 + res / REL).save(SITE + 'mi.webp', quality=88, method=6)
def milieu(): return lire(grille(), 2048, 1559) + (np.asarray(Image.open(SITE + 'mi.webp').convert('L')).astype(np.float32) - 128) * REL
def tuile(a):
    i, j, q = a; M = 144; c = COTE + 2 * M; x0, y0 = 2 * X0 + i * PAS - BORD - M, 2 * Y0 + j * PAS - BORD - M; m = 62.5; k = slice(M, M + COTE)
    d = np.asarray(mosaique(11, 'dem', x0, y0, c, c, (128, 0, 0))).astype(np.float32); H = np.maximum(d[..., 0] * 256 + d[..., 1] + d[..., 2] / 256 - 32768, 0); md = nd.median_filter(H, 5); H = np.where(np.abs(H - md) > 45, md, H)
    V = vecteurs(11, 11, x0, y0, c, c, ['waterarea', 'river']); wa = surface(V['waterarea'], c, c); rv = traits(V['river'], c, c, lambda P: 1.7)
    big = np.asarray(Image.fromarray(np.load('sea.npy')[max(0, y0 // 2 - Y0):max(0, y0 // 2 - Y0) + c // 2 + 2, max(0, x0 // 2 - X0):max(0, x0 // 2 - X0) + c // 2 + 2])).astype(bool)
    H = lacs(H, wa, m, 120); eau = (wa > .45) | ((rv > .5) & (H < 1700)) | (nd.binary_opening(H <= .3, iterations=2) & (wa > .1))
    P = np.asarray(mosaique(11, 'ph', x0, y0, c, c, (20, 40, 70))).astype(np.float32) / 255; l, _ = lumiere(G(H, .7), m, 1.9); t = sol(P, H, m, eau); r = rive(eau)
    w, h = 2 * LW, 2 * LH; b = lambda o, n: (o * PAS - BORD) / n; mi = MI if (MI := globals().get('_mi')) is not None else globals().setdefault('_mi', milieu())
    res = H[k, k] - lire(mi, COTE, COTE, b(i, w), b(j, h), b(i, w) + COTE / w, b(j, h) + COTE / h); at = np.zeros((1024, 1024), np.float32); at[:512, :512] = l[k, k] * 255; at[:512, 512:] = t[k, k] * 255; at[512:, :512] = r[k, k]; at[512:, 512:] = 128 + res / 2
    os.makedirs(SITE + 'tuiles', exist_ok=True); p = SITE + f'tuiles/{i}_{j}.webp'; gris(at).save(p, quality=q, method=6); return i, j, os.path.getsize(p), float(np.percentile(np.abs(res), 99.5)), float((np.abs(res) > 254).mean())
if __name__ == '__main__':
    quoi = sys.argv[1:] or ['pays', 'tuiles']
    if 'pays' in quoi: pays(); print({f: os.path.getsize(SITE + f) for f in ('pays.jpg', 'mi.webp')})
    if 'tuiles' in quoi:
        T = utiles()
        with cf.ProcessPoolExecutor(4) as ex: R = list(ex.map(tuile, [(i, j, 62) for i, j in T]))
        print(len(R), 'tuiles', sum(r[2] for r in R) / 1e6, 'Mo', max(r[3] for r in R), max(r[4] for r in R)); open(SITE + 'tuiles/index.js', 'w').write('// Tuiles fines disponibles (colonne_ligne), voir tools/planches.py\nwindow.TUILES = "' + ' '.join(f'{i}_{j}' for i, j in T) + '".split(" ");\n')
    if quoi[0] == 'essai': print(tuile((int(quoi[1]), int(quoi[2]), int(quoi[3]))))
