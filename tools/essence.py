#!/usr/bin/env python3
"""Stations-service au bord des routes : écrit site/essence.js.

python3 tools/essence.py <fichier> où <fichier> est la réponse JSON d'un serveur Overpass à :
[out:json][timeout:90];nwr[amenity=fuel](33.3,134.9,37.2,140.1);out center tags;
Garde les stations à moins de 300 m d'un tronçon de site/legs.js ou d'une variante de site/virages.js. Données © contributeurs OpenStreetMap (ODbL).
"""
import json, math, os, re, sys
ici = os.path.dirname(os.path.abspath(__file__)); site = os.path.join(ici, '..', 'site'); MAX = .3
MARQUES = [('ENEOS|エネオス|エネジェット|JOMO|ゼネラル|エッソ|Esso|Mobil|モービル', 'ENEOS'), ('apollostation|アポロ', 'apollostation'), ('出光|idemitsu', 'Idemitsu'), ('コスモ|cosmo', 'Cosmo'), ('シェル|shell', 'Shell'), ('キグナス|kygnus', 'Kygnus'), ('ソラト|solato|太陽石油', 'Solato'), (r'\bJA\b|JA-?SS|農協|ホクレン', 'JA-SS'), ('伊藤忠|itochu', 'Itochu'), ('三菱|mitsubishi', 'Mitsubishi'), ('costco|コストコ', 'Costco')]
def decode(s):
    o = []; i = 0; p = [0, 0]
    while i < len(s):
        for k in (0, 1):
            r = sh = 0
            while True:
                c = ord(s[i]) - 63; i += 1; r |= (c & 31) << sh; sh += 5
                if c < 32: break
            p[k] += ~(r >> 1) if r & 1 else r >> 1
        o.append((p[0] / 1e5, p[1] / 1e5))
    return o
def ecart(p, a, b):
    c = math.cos(math.radians(p[0])); x, y, dx, dy = (p[1] - a[1]) * c, p[0] - a[0], (b[1] - a[1]) * c, b[0] - a[0]; n = dx * dx + dy * dy
    t = max(0, min(1, (x * dx + y * dy) / n)) if n else 0; return math.hypot(x - t * dx, y - t * dy) * 111.2
def heures(h):
    if h == '24/7': return h
    m = re.fullmatch(r'(?:Mo-Su\s+)?0?(\d{1,2}:\d\d)-0?(\d{1,2}:\d\d)', h or ''); return f'{m[1]}-{m[2]}' if m else ''
legs = json.loads(re.search(r'=(\{.*\})', open(os.path.join(site, 'legs.js')).read(), re.S)[1]); PAS = .01; grille = {}
legs.update(json.loads(re.search(r'VIRAGES = (\{.*\})', open(os.path.join(site, 'virages.js')).read(), re.S)[1]))
for l in legs.values():
    if l.get('f'): continue
    P = decode(l['p'])
    for a, b in zip(P, P[1:]):
        n = max(1, math.ceil(max(abs(a[0] - b[0]), abs(a[1] - b[1])) / PAS))
        for i in range(n + 1): grille.setdefault((math.floor((a[0] + (b[0] - a[0]) * i / n) / PAS), math.floor((a[1] + (b[1] - a[1]) * i / n) / PAS)), set()).add((a, b))
out = []
for e in json.load(open(sys.argv[1]))['elements']:
    t = e['tags']; p = (e.get('lat') or e['center']['lat'], e.get('lon') or e['center']['lon']); nom = ' '.join(t.get(k, '') for k in ('brand', 'brand:en', 'name', 'name:en', 'operator'))
    if t.get('access') in ('private', 'no') or t.get('fuel:octane_91') == 'no' or re.search('オートガス|LPG|LPガス|水素|hydrogen|天然ガス', nom, re.I) and t.get('fuel:octane_91') != 'yes': continue
    y, x = math.floor(p[0] / PAS), math.floor(p[1] / PAS); S = set().union(*(grille.get((y + i, x + j), ()) for i in (-1, 0, 1) for j in (-1, 0, 1)))
    if not S or min(ecart(p, a, b) for a, b in S) > MAX: continue
    m = next((v for r, v in MARQUES if re.search(r, nom, re.I)), ''); q = [round(p[0], 4), round(p[1], 4), m, heures(t.get('opening_hours'))]
    while q[-1] == '' and len(q) > 2: q.pop()
    if not any(abs(o[0] - q[0]) < .0004 and abs(o[1] - q[1]) < .0004 for o in out): out.append(q)
out.sort()
with open(os.path.join(site, 'essence.js'), 'w') as f:
    f.write("// Stations-service à moins de 300 m des routes, écrites par tools/essence.py : [lat, lon, marque, heures]. © contributeurs OpenStreetMap (ODbL), relevé de décembre 2026\nwindow.ESSENCE = [\n" + ',\n'.join(json.dumps(q, separators=(',', ':'), ensure_ascii=False) for q in out) + '\n];\n')
print(len(out), 'stations', os.path.getsize(os.path.join(site, 'essence.js')), 'octets', sum(not (len(q) > 2 and q[2]) for q in out), 'sans marque', sum(len(q) > 3 for q in out), 'avec heures')
