# Grille d'altitude du pays (site/terrain.js) et masque de mer (sea.npy), lus ensuite par planches.py
import numpy as np, base64, io
from PIL import Image
from scipy import ndimage as nd
H=np.load("H.npy");h,w=H.shape
sea=H<=0.2
lab,k=nd.label(sea);sz=np.bincount(lab.ravel());big=sz>4000;big[0]=False;sea=big[lab]
np.save("sea.npy",sea)
X0,Y0=229011,101988;n=2**10*256
# height grid
gw=700;gh=round(gw*h/w)
Hh=np.where(sea,0,np.maximum(H,0))
g=np.asarray(Image.fromarray(Hh.astype(np.float32)).resize((gw,gh),Image.BOX))
g=np.clip(np.round(g*10),0,65535).astype(np.uint16) # decimetres
a=np.zeros((gh,gw,3),np.uint8);a[...,0]=g>>8;a[...,1]=g&255
b=io.BytesIO();Image.fromarray(a).save(b,"PNG",optimize=True)
open("../site/terrain.js","w").write("// Altitudes (décimètres, R*256+V) : grille %dx%d, projection Mercator. Source : Terrain Tiles (AWS Open Data).\nwindow.TERRAIN={w:%d,h:%d,x0:%r,x1:%r,y0:%r,y1:%r,png:'data:image/png;base64,%s'};\n"%(gw,gh,gw,gh,X0/n,(X0+w)/n,Y0/n,(Y0+h)/n,base64.b64encode(b.getvalue()).decode()))
print(gw,gh,len(b.getvalue()))
