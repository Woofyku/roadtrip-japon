import math,os,subprocess,concurrent.futures as cf
from PIL import Image
import numpy as np
Z=10;W,E,S,N=134.5,140.45,33.35,37.05
n=2**Z*256
mx=lambda lo:(lo+180)/360*n
my=lambda la:(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
x0,x1,y0,y1=int(mx(W)),int(mx(E)),int(my(N)),int(my(S))
print(x0,x1,y0,y1,x1-x0,y1-y0)
os.makedirs('tiles',exist_ok=True)
T=[(x,y) for x in range(x0//256,x1//256+1) for y in range(y0//256,y1//256+1)]
def get(t):
    p=f"tiles/{t[0]}_{t[1]}.png"
    if not os.path.exists(p): subprocess.run(["curl","-sf","--retry","4","-o",p,f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{t[0]}/{t[1]}.png"],check=True)
with cf.ThreadPoolExecutor(12) as ex: list(ex.map(get,T))
X0,Y0=x0//256*256,y0//256*256
H=np.zeros(((y1//256+1)*256-Y0,(x1//256+1)*256-X0),np.float32)
for x,y in T:
    a=np.asarray(Image.open(f"tiles/{x}_{y}.png").convert("RGB")).astype(np.float32)
    H[y*256-Y0:y*256-Y0+256,x*256-X0:x*256-X0+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
H=H[y0-Y0:y1-Y0,x0-X0:x1-X0];np.save("H.npy",H)
print(H.shape,H.min(),H.max(),len(T))
