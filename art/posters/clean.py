import sys,json,os
import numpy as np
from PIL import Image,ImageFilter
d,style=sys.argv[1],sys.argv[2]; only=sys.argv[3:]
SH=json.load(open(d+'/shots.json')); W,H=1600,900
def L(n): return np.asarray(Image.open(n).convert('RGB').resize((W,H),Image.LANCZOS),np.float32)/255
def B(a,r): return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)),np.float32)/255
hexc=lambda h: np.array([int(h[i:i+2],16) for i in(1,3,5)],np.float32)/255
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def disc(cx,cy,r): return np.clip(r-np.hypot(xx-cx,yy-cy)+.5,0,1)[...,None]
for n,o in SH.items():
    if only and n not in only: continue
    k,w=L(f'{d}/{n}_k.png'),L(f'{d}/{n}_w.png')
    a=np.clip(1-(w-k).mean(2),0,1)[...,None]
    cx=W*o.get('lx',.5)
    if style=='dark':
        b=np.ones((H,W,3),np.float32)*hexc('#211e28'); g=np.exp(-(((xx-cx)/620)**2+((yy-400)/430)**2))[...,None]; b=b+g*(hexc('#4a4556')-hexc('#211e28'))
    elif style=='cream':
        b=np.ones((H,W,3),np.float32)*hexc('#e6dfd0'); b=b*(1-disc(cx,470,400))+disc(cx,470,400)*hexc('#f3eee3')
    elif style=='disc':
        b=np.ones((H,W,3),np.float32)*hexc('#1d1b22'); b=b*(1-disc(cx,520,430))+disc(cx,520,430)*hexc('#e9e3d6')
    b=b+np.random.default_rng(1).uniform(-.5,.5,(H,W,1)).astype(np.float32)/255
    out=b*(1-a)+k
    Image.fromarray((np.clip(out,0,1)*255).astype('uint8')).save(f'{d}/{n}_{style}.png')
