import json,glob,math,os
import numpy as np
from legs_src import L

for k in L:
    f='osrm/'+k.replace('>','_')+'.json'
    if not os.path.exists(f):continue
    r=json.load(open(f))['routes'][0];g=np.array(r['geometry']['coordinates'])
    x=g[:,0]*111.3*.817;y=g[:,1]*111.3
    s=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(y)))]
    q=np.arange(0,s[-1],.1);X=np.interp(q,s,x);Y=np.interp(q,s,y);n=len(q);hit=np.zeros(n,bool)
    for i in range(n):
        m=(np.hypot(X-X[i],Y-Y[i])<.04)&(abs(q-q[i])>.6)
        hit[i]=m.any()
    if hit.sum()*.1>1.5:
        ix=np.where(hit)[0];gr=np.split(ix,np.where(np.diff(ix)>10)[0]+1)
        print(k,'%.1f km doublés'%(hit.sum()*.1),[(round(q[a[0]]),round(q[a[-1]]),round(np.interp(q[a[len(a)//2]],s,g[:,1]),4),round(np.interp(q[a[len(a)//2]],s,g[:,0]),4)) for a in gr if len(a)>5][:6])
