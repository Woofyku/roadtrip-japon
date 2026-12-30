import numpy as np, math, json, base64, io
from PIL import Image
from scipy import ndimage as nd
H=np.load("H.npy");h,w=H.shape
sea=H<=0.2
lab,k=nd.label(sea);sz=np.bincount(lab.ravel());big=sz>4000;big[0]=False;sea=big[lab]
# lakes: large perfectly flat areas above sea level
rng=nd.maximum_filter(H,3)-nd.minimum_filter(H,3)
flat=(rng<0.35)&~sea&(H>1.5)
lab,k=nd.label(flat);sz=np.bincount(lab.ravel())
ids=[i for i in np.argsort(-sz)[:200] if i and sz[i]>90]
objs=nd.find_objects(lab)
X0,Y0=229011,101988;n=2**10*256
def ll(x,y):
    return (x+X0)/n*360-180, math.degrees(math.atan(math.sinh(math.pi*(1-2*(y+Y0)/n))))
lake=np.zeros_like(sea)
for i in ids:
    s=objs[i-1];cy=(s[0].start+s[0].stop)/2;cx=(s[1].start+s[1].stop)/2
    z=H[lab==i].mean()
    if len(ids)and sz[i]>250: print(sz[i],[round(v,3) for v in ll(cx,cy)],round(float(z)))
    lake|=lab==i
def px_of(lo,la): return int((lo+180)/360*n-X0),int((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n-Y0)
for name,lo,la,rad,tol in [('Motosu',138.585,35.464,30,2.5),('Shoji',138.611,35.489,12,2.5),('Sai',138.685,35.498,28,2.5),('Kawaguchi',138.750,35.513,45,2.5),('Yamanaka',138.868,35.421,40,2.5),('Ashi',139.000,35.208,45,2.5),('Hamana',137.59,34.735,0,1)]:
    if not rad: continue
    x,y=px_of(lo,la);c=H[y-rad:y+rad,x-rad:x+rad];z=np.median(H[y-1:y+2,x-1:x+2])
    m=abs(c-z)<tol;l2,_=nd.label(m);m=l2==l2[rad,rad];print(name,round(float(z)),m.sum(),'px')
    if m.sum()<1500: lake[y-rad:y+rad,x-rad:x+rad]|=nd.binary_opening(m)
lake=nd.binary_dilation(lake,iterations=1)
np.save("lake.npy",lake);np.save("sea.npy",sea)
# relief colours
stops=[(0,(240,240,234)),(150,(234,235,226)),(600,(222,225,213)),(1200,(210,212,200)),(1900,(206,204,194)),(2400,(222,220,214)),(2800,(246,246,244)),(3300,(255,255,255))]
xs=[s[0] for s in stops]
rgb=np.stack([np.interp(H,xs,[s[1][c] for s in stops]) for c in range(3)],-1).astype(np.float32)
px=125.0
Hs=nd.gaussian_filter(H,.7)
gy,gx=np.gradient(Hs,px)
def shade(az,alt,zf):
    a=math.radians(az);e=math.radians(alt)
    nx,ny,nz=-gx*zf,-gy*zf,np.ones_like(gx);l=np.sqrt(nx*nx+ny*ny+1)
    return (nx*math.sin(a)*math.cos(e)-ny*math.cos(a)*math.cos(e)+nz*math.sin(e))/l
sh=.7*shade(315,42,2.0)+.3*shade(20,50,1.6)
f=np.clip(.68+.44*sh,.6,1.06)[...,None]
rgb*=f
deep=np.clip(-nd.gaussian_filter(H,3)/2500,0,1)[...,None]**.55
seac=np.array([214,225,229])*(1-deep)+np.array([190,206,214])*deep
rgb=np.where(sea[...,None],seac,rgb)
rgb=np.where(lake[...,None]&~sea[...,None],np.array([178,200,211]),rgb)
# coast line: soft white edge
edge=nd.gaussian_filter(sea.astype(np.float32),1.2);e=np.clip(1-abs(edge-.35)*4,0,1)[...,None]*.8*sea[...,None]
rgb=rgb*(1-e)+np.array([150,168,178])*e
yy,xx=np.mgrid[0:h,0:w];ed=np.clip(np.minimum(np.minimum(xx,w-1-xx),np.minimum(yy,h-1-yy))/220,0,1)[...,None];ed=ed*ed*(3-2*ed)
rgb=rgb*ed+np.array([200,213,219])*(1-ed)
im=Image.fromarray(np.clip(rgb,0,255).astype(np.uint8)).resize((4096,round(h*4096/w)),Image.LANCZOS)
im.save("../site/relief.jpg",quality=84,progressive=True,optimize=True)
im.resize((1400,1066)).save("prev.png")
# height grid
gw=700;gh=round(gw*h/w)
Hh=np.where(sea,0,np.maximum(H,0))
g=np.asarray(Image.fromarray(Hh.astype(np.float32)).resize((gw,gh),Image.BOX))
g=np.clip(np.round(g*10),0,65535).astype(np.uint16) # decimetres
a=np.zeros((gh,gw,3),np.uint8);a[...,0]=g>>8;a[...,1]=g&255
b=io.BytesIO();Image.fromarray(a).save(b,"PNG",optimize=True)
open("../site/terrain.js","w").write("// Altitudes (décimètres, R*256+V) : grille %dx%d, projection Mercator. Source : Terrain Tiles (AWS Open Data).\nwindow.TERRAIN={w:%d,h:%d,x0:%r,x1:%r,y0:%r,y1:%r,png:'data:image/png;base64,%s'};\n"%(gw,gh,gw,gh,X0/n,(X0+w)/n,Y0/n,(Y0+h)/n,base64.b64encode(b.getvalue()).decode()))
print(gw,gh,len(b.getvalue()),im.size)
