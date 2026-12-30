import json,math,os,sys,subprocess,time
from legs_src import P,L
def hav(a,b):
    r=math.radians;d=math.sin(r(b[0]-a[0])/2)**2+math.cos(r(a[0]))*math.cos(r(b[0]))*math.sin(r(b[1]-a[1])/2)**2
    return 12742*math.asin(math.sqrt(d))
def enc(pts):
    o='';p=[0,0]
    for la,lo in pts:
        for i,v in enumerate((round(la*1e5),round(lo*1e5))):
            d=v-p[i];p[i]=v;d=~(d<<1) if d<0 else d<<1
            while d>=32:o+=chr((32|d&31)+63);d>>=5
            o+=chr(d+63)
    return o
def dp(pts,eps):
    if len(pts)<3:return pts
    a,b=pts[0],pts[-1];k=math.cos(math.radians(a[0]));dx,dy=(b[1]-a[1])*k,b[0]-a[0];n=dx*dx+dy*dy;m=0;j=0
    for i in range(1,len(pts)-1):
        px,py=(pts[i][1]-a[1])*k,pts[i][0]-a[0];t=max(0,min(1,(px*dx+py*dy)/n)) if n else 0
        d=math.hypot(px-t*dx,py-t*dy)
        if d>m:m=d;j=i
    return dp(pts[:j+1],eps)[:-1]+dp(pts[j:],eps) if m>eps else [a,b]
sys.setrecursionlimit(9999)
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
