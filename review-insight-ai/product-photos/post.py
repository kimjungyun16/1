import sys,numpy as np
from PIL import Image
try: import oidn; print([x for x in dir(oidn) if not x.startswith('_')][:60])
except Exception as e: print('oidn',e)
def tone(x,ex):
    x=np.maximum(x*ex,0); a,b,c,d,e=2.51,.03,2.43,.59,.14; y=x*.62; y=np.clip(y*(a*y+b)/(y*(c*y+d)+e),0,1)
    x=.55*y+.45*np.clip(x/(1+.18*x),0,1); return np.where(x<=.0031308,12.92*x,1.055*np.clip(x,0,1)**(1/2.4)-.055)
if __name__=='__main__':
    for n in sys.argv[1].split(','):
        a=np.load(n+'.npy'); print(n,a.shape,np.percentile(a[...,:3],[5,50,95,99.5])); Image.fromarray((tone(a[...,:3],float(sys.argv[2]))*255+.5).clip(0,255).astype('u1')).save(n+'_raw.png')
