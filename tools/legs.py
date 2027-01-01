import json,math,os,sys,subprocess,time
from legs_src import P,L
from tracer import hav,enc,dp
osrm='--simple' not in sys.argv;out={};os.makedirs('osrm',exist_ok=True)
for k,v in L.items():
    a,b=k.split('>');A,B=P[a],P[b]
    if v=="ferry":
        pts=[A,(34.52,136.90),(34.565,136.98),B];out[k]=dict(km=round(sum(hav(p,q) for p,q in zip(pts,pts[1:]))),min=55,f=1,p=enc(pts));continue
    if not v and not osrm: continue
    pts=[A,*v,B]
    if osrm:
        f='osrm/'+k.replace('>','_')+'.json'
        if not os.path.exists(f):
            u="https://router.project-osrm.org/route/v1/driving/"+';'.join(f'{q[1]},{q[0]}' for q in pts)+"?overview=full&geometries=geojson&continue_straight=false"
            subprocess.run(['curl','-sf','--retry','3','-m','60','-o',f,u],check=True);time.sleep(1.1)
        r=json.load(open(f))['routes'][0];g=[(y,x) for x,y in r['geometry']['coordinates']]
        d=sum(hav(p,q) for p,q in zip(pts,pts[1:]))
        print(k,round(r['distance']/1000),'km',round(r['duration']/60),'min','ratio %.2f'%(r['distance']/1000/d),len(g))
        out[k]=dict(km=round(r['distance']/1000),min=round(r['duration']/60),p=enc(dp(g,.00006)))
    else:
        km=sum(hav(p,q) for p,q in zip(pts,pts[1:]))*1.25;out[k]=dict(km=round(km),min=round(km/42*60),e=1,p=enc(pts))
hdr="// Tronçons de route entre lieux. km, min (estimation voiture), p = tracé (polyline5), f = ferry, e = tracé simplifié.\n"
open("../site/legs.js","w").write(hdr+"window.LEGS={\n"+",\n".join(json.dumps(k)+":"+json.dumps(v) for k,v in out.items())+"\n};\n")
print(len(out),os.path.getsize("../site/legs.js"))
