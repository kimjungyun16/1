import sys,numpy as np,os
from PIL import Image,ImageFilter
from pyoidn import denoise
from post import tone
EX=dict(cream=1.32,tube=1.38,ampoule=1.34)
for n in sys.argv[1].split(','):
    a=np.load(n+'.npy'); c,al,no=[np.ascontiguousarray(a[...,i:i+3],np.float32) for i in(0,3,6)]
    al=denoise(np.clip(al,0,1)); no=denoise(np.clip(no*.5+.5,0,1))*2-1
    x=denoise(np.maximum(c,0),np.clip(al,0,1).astype('f4'),np.clip(no,-1,1).astype('f4'),hdr=True,clean_aux=True)
    h,w=x.shape[:2]; yy,xx=np.mgrid[0:h,0:w]; v=1-.10*(((xx/w-.5)*2)**2+((yy/h-.5)*2)**2)/2
    y=tone(x*v[...,None],EX[n]); g=np.random.default_rng(1).normal(0,.0028,(h,w,1)); y=np.clip(y+g,0,1)
    im=Image.fromarray((y*255+.5).astype('u1')).filter(ImageFilter.UnsharpMask(1.2,45,2)); im.save(n+'_final.png')
    o={'cream':'cream','tube':'sun','ampoule':'amp'}[n]; d='/home/claude/review-insight-ai/frontend/public/products'; os.makedirs(d,exist_ok=True); im.save(f'{d}/{o}.jpg',quality=88,progressive=True,subsampling=0); print(o,os.path.getsize(f'{d}/{o}.jpg')//1024,'KB')
