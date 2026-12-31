#!/usr/bin/env python3
"""Photos des lieux : recadre des originaux de Wikimedia Commons et écrit site/photos/ et site/photos.js.

python3 tools/photos.py <dossier> où <dossier> contient choix.json : {clé: {"f": fichier, "x", "y": centre du
recadrage de 0 à 1, "a": auteur, "l": licence, "u": lien de la licence, "s": page Commons}} et les fichiers.
tools/photos.json dit à quelles activités (t) et étapes (e) sert chaque photo, et la décrit (d).
"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageFilter, ImageOps
ici = os.path.dirname(os.path.abspath(__file__)); site = os.path.join(ici, '..', 'site'); src = sys.argv[1]
fiches = json.load(open(os.path.join(ici, 'photos.json'))); choix = json.load(open(os.path.join(src, 'choix.json')))
lieux = json.loads(subprocess.run(['node', '-e', 'const {TEMPLATES,PLACES}=require("./tests/helpers/site.js"),t={},e={};for(const T of Object.values(TEMPLATES))for(const d of T.days)for(const a of d.acts)if("lat" in a)t[a.t]=[a.lat,a.lon];for(const k in PLACES)e[k]=PLACES[k].slice(1,3);console.log(JSON.stringify({t,e}))'], cwd=os.path.join(ici, '..'), capture_output=True, text=True, check=True).stdout)
def cadre(im, r, x, y):
    w, h = im.size; W, H = (h * r, h) if w > h * r else (w, w / r); return im.crop((round((w - W) * x), round((h - H) * y), round((w - W) * x + W), round((h - H) * y + H)))
os.makedirs(os.path.join(site, 'photos', 'p'), exist_ok=True); out = {}
deja = json.loads(open(os.path.join(site, 'photos.js')).read().split('window.PHOTOS = ', 1)[1].rstrip().rstrip(';'))  # une photo absente de choix.json garde sa version actuelle
def ecrire(k):
    c = choix[k]; im = ImageOps.exif_transpose(Image.open(os.path.join(src, c['f']))).convert('RGB'); x, y = c.get('x', .5), c.get('y', .5)
    grande, vue = os.path.join(site, 'photos', k + '.webp'), cadre(im, 1.5, x, y).resize((960, 640), Image.LANCZOS)
    for flou, q in [(0, 68), (0, 62), (0, 56), (.5, 60), (.5, 52), (.7, 54), (.7, 46)]:  # feuillages et foules : on lisse le grain pour rester sous 105 ko
        (vue.filter(ImageFilter.GaussianBlur(flou)) if flou else vue).save(grande, quality=q, method=6)
        if os.path.getsize(grande) < 105000: break
    cadre(im, 1, c.get('px', x), y).resize((264, 264), Image.LANCZOS).save(os.path.join(site, 'photos', 'p', k + '.webp'), quality=72, method=6)
with ThreadPoolExecutor(4) as t: list(t.map(ecrire, [k for k in fiches if k in choix]))
for k, f in fiches.items():
    c = choix.get(k)
    if not c:
        if k in deja: out[k] = deja[k]
        else: print('sans photo :', k)
        continue
    p = next((lieux['t'][t] for t in f.get('t', []) if t in lieux['t']), None) or next((lieux['e'][e] for e in f.get('e', [])), None)
    out[k] = {**{n: f[n] for n in 'dte' if n in f}, **({'p': p} if p else {}), 'a': c['a'], 'l': c['l'], **({'u': c['u']} if c.get('u') else {}), 's': c['s']}
with open(os.path.join(site, 'photos.js'), 'w') as o:
    o.write('// Photos des lieux, écrites par tools/photos.py : d description, t activités, e étapes, p position, a auteur, l licence, u lien de la licence, s original\nwindow.PHOTOS = {\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in out.items()) + '\n};\n')
print(len(out), 'photos')
