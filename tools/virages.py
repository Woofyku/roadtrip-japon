"""Variantes à virages : calcule avec OSRM les tracés décrits dans virages.json et écrit site/virages.js.

via : points de passage, écrits recalés sur la route pour le lien Google Maps. peage : péage de la route elle-même, en yens à moto. saison : premier et dernier jour d'ouverture (mois-jour).
min : temps corrigé à la main quand OSRM est trop optimiste sur une route étroite. sauf : jours de la semaine interdits aux motos (0 dimanche). si, stops : étapes du jour à remplacer. sans : activités qui n'ont plus lieu.
"""
import json,os,re,subprocess,time
from legs_src import P
from tracer import enc,dp
V=json.load(open('virages.json'));os.makedirs('osrm',exist_ok=True);out={}
for k,v in V.items():
    a,b=v['de'].split('>');f=f'osrm/virages_{k}.json'
    if not os.path.exists(f):
        q=';'.join(f'{x},{y}' for y,x in [P[a],*v['via'],P[b]])
        subprocess.run(['curl','-sf','--retry','3','-m','40','-o',f,f'https://router.project-osrm.org/route/v1/driving/{q}?overview=full&geometries=geojson&steps=true&continue_straight=false'],check=True);time.sleep(1.1)
    R=json.load(open(f));r=R['routes'][0];recale=[[round(w['location'][1],5),round(w['location'][0],5)] for w in R['waypoints'][1:-1]];S=[s for l in r['legs'] for s in l['steps']]
    auto=sum(s['distance'] for s in S if re.search(r'(^|;\s*)[EC]\d+[A-Z]?(\s*;|$)',s.get('ref','')))/1000
    out[k]={**{n:x for n,x in v.items() if n!='min'},'via':recale,'km':round(r['distance']/1000),'min':v.get('min') or round(r['duration']/60),**({'auto':round(auto)} if auto>1.5 else {}),'p':enc(dp([(y,x) for x,y in r['geometry']['coordinates']],.00006))}
    print(k,out[k]['km'],'km',out[k]['min'],'min, autoroute',round(auto))
with open('../site/virages.js','w') as o:
    o.write("// Variantes à virages, écrites par tools/virages.py d'après tools/virages.json. de : tronçon remplacé, km et min, auto : km d'autoroute, p : tracé (polyline5). Relevé en décembre 2026.\nwindow.VIRAGES = {\n"+',\n'.join(f'  {json.dumps(k)}: {json.dumps(v,ensure_ascii=False)}' for k,v in out.items())+'\n};\n')
