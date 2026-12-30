"""Kilomètres d'autoroute par tronçon, reconnus à leur numéro (E1, E1A, C3...). Affiche ce qui va dans PRIX.autoroute (site/prix.js).

Quelques sections numérotées E sont gratuites : le péage calculé est donc plutôt un maximum.
"""
import json,re,subprocess,sys,time
from legs_src import P,L
part=int(sys.argv[1]) if len(sys.argv)>1 else 0;parts=int(sys.argv[2]) if len(sys.argv)>2 else 1;out={}
for k,v in list(L.items())[part::parts]:
    if v=="ferry":continue
    a,b=k.split('>');q=';'.join(f'{x},{y}' for y,x in [P[a],*v,P[b]])
    r=json.loads(subprocess.run(['curl','-sf','--retry','3','-m','30',f"https://router.project-osrm.org/route/v1/driving/{q}?overview=false&steps=true&continue_straight=false"],check=True,capture_output=True).stdout)['routes'][0]
    m=sum(s['distance'] for l in r['legs'] for s in l['steps'] if re.search(r'(^|;\s*)[EC]\d+[A-Z]?(\s*;|$)',s.get('ref','')))
    if m>1500:out[k]=round(m/1000)
    time.sleep(1)
print(json.dumps(out))
