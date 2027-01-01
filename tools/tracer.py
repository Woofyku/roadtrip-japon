"""Outils de tracé : distance, encodage polyline5, simplification."""
import math,sys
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
