import sys, math, numpy as np, mitsuba as mi
from PIL import Image, ImageDraw, ImageFont, ImageFilter
mi.set_variant('llvm_ad_rgb')
from mitsuba import ScalarTransform4f as T
FD='/home/claude/review-insight-ai/frontend/node_modules/pretendard/dist/public/static/alternative/Pretendard-%s.ttf'
F=lambda w,s: ImageFont.truetype(FD%w,s)
def srgb(h): h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]; return [((x+.055)/1.055)**2.4 if x>.04045 else x/12.92 for x in c]
rgb=lambda h:{'type':'rgb','value':srgb(h)}

# ── 형상
def write(name,V,Fc,UV,N=None):
    V=np.asarray(V,np.float32); Fc=np.asarray(Fc,np.int32); UV=np.asarray(UV,np.float32)
    if N is None:
        N=np.zeros_like(V); a,b,c=V[Fc[:,0]],V[Fc[:,1]],V[Fc[:,2]]; n=np.cross(b-a,c-a)
        for i in range(3): np.add.at(N,Fc[:,i],n)
    N=(N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)).astype(np.float32)
    dt=np.dtype([('p','<f4',3),('n','<f4',3),('t','<f4',2)]); A=np.zeros(len(V),dt); A['p'],A['n'],A['t']=V,N,UV
    B=np.zeros(len(Fc),np.dtype([('c','u1'),('i','<i4',3)])); B['c']=3; B['i']=Fc
    with open(name,'wb') as f:
        f.write(f"ply\nformat binary_little_endian 1.0\nelement vertex {len(V)}\n{''.join(f'property float {k}'+chr(10) for k in ('x','y','z','nx','ny','nz','u','v'))}element face {len(Fc)}\nproperty list uchar int vertex_indices\nend_header\n".encode()); f.write(A.tobytes()); f.write(B.tobytes())
    return name
def fillet(P,n=10):
    # P: (r, z, 모서리 반경) 목록 → 모서리를 둥글린 단면
    out=[]; P=[np.array(p[:2],float) for p in P],[p[2] if len(p)>2 else 0 for p in P]
    for i,(p,r) in enumerate(zip(*P)):
        if not r or i in(0,len(P[0])-1): out.append(p); continue
        a,b=P[0][i-1]-p,P[0][i+1]-p; la,lb=np.linalg.norm(a),np.linalg.norm(b); a/=la;b/=lb
        ang=math.acos(np.clip(a@b,-1,1)); d=min(r/math.tan(ang/2),la*.49,lb*.49); r=d*math.tan(ang/2); m=(a+b)/np.linalg.norm(a+b); c=p+m*r/math.sin(ang/2); s,e=p+a*d-c,p+b*d-c
        t0,t1=math.atan2(s[1],s[0]),math.atan2(e[1],e[0]); dt=(t1-t0+math.pi)%(2*math.pi)-math.pi
        out+= [c+r*np.array([math.cos(t0+dt*k/n),math.sin(t0+dt*k/n)]) for k in range(n+1)]
    return np.array(out)
def lathe(name,P,seg=256,ridge=None,arc=False):
    # 단면은 아래 중심 → 바깥 → 위 중심 순서. v는 높이 비율
    P=fillet(P); Q=[P[0]]
    for a,b in zip(P,P[1:]):
        k=max(1,int(np.linalg.norm(b-a)/.35)); Q+=[a+(b-a)*j/k for j in range(1,k+1)]
    P=np.array(Q); d=np.gradient(P,axis=0); nr,nz=d[:,1],-d[:,0]; z0,z1=P[:,1].min(),P[:,1].max()
    V,UV,N=[],[],[]; vv=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))])/(2*math.pi*P[:,0].max()) if arc else (P[:,1]-z0)/(z1-z0)
    for j in range(seg+1):
        u=j/seg; th=2*math.pi*(u-.5)-math.pi/2; c,s=math.cos(th),math.sin(th); k=1+(ridge(th) if ridge else 0)
        V.append(np.stack([P[:,0]*c*k,P[:,0]*s*k,P[:,1]],1)); N.append(np.stack([nr*c,nr*s,nz],1)); UV.append(np.stack([np.full(len(P),u*(3 if arc else 1)),vv*(3 if arc else 1)],1))
    m=len(P); f=[]
    for j in range(seg):
        a=np.arange(m-1)+j*m; f+=[np.stack([a,a+m,a+m+1],1),np.stack([a,a+m+1,a+1],1)]
    return write(name,np.concatenate(V),np.concatenate(f),np.concatenate(UV),None if ridge else np.concatenate(N))
def grid(name,fn,nu,nv,arc=False):
    u,v=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv)); P3=np.stack(fn(u,v),-1); p=P3.reshape(-1,3)
    if arc: L=np.concatenate([np.zeros((nv,1)),np.cumsum(np.linalg.norm(np.diff(P3[...,:2],axis=1),axis=2),axis=1)],1); u=L/L[:,-1:]
    i=np.arange(nu*nv).reshape(nv,nu); a,b,c,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,1:].ravel(),i[1:,:-1].ravel()
    return write(name,p,np.concatenate([np.stack([a,b,c],1),np.stack([a,c,d],1)]),np.stack([u.ravel(),v.ravel()],1))
def cyc(name,depth=26,w=140,r=16):
    # 바닥에서 벽으로 이어지는 촬영용 곡면 배경
    def fn(u,v):
        L1,La=60+depth,r*math.pi/2; s=v*(L1+La+90); y=np.where(s<L1,s-60,np.where(s<L1+La,depth+r*np.sin((s-L1)/r),depth+r)); z=np.where(s<L1,0,np.where(s<L1+La,r-r*np.cos((s-L1)/r),r+s-L1-La)); return (u-.5)*w,y,z
    return grid(name,fn,3,400)
shape=lambda f,b,**k:{'type':'ply','filename':f,'bsdf':b,**k}
def tex(img,name): img.transpose(Image.FLIP_TOP_BOTTOM).save(name); return {'type':'bitmap','filename':name,'filter_type':'bilinear','wrap_mode':'mirror'}
def center(d,y,t,f,fill,w,sp=0):
    if not sp: d.text((w/2,y),t,font=f,fill=fill,anchor='mm'); return
    W=sum(f.getlength(c) for c in t)+sp*(len(t)-1); x=w/2-W/2
    for c in t: d.text((x,y),c,font=f,fill=fill,anchor='lm'); x+=f.getlength(c)+sp
def pr(color,rough=.35,spec=.5,**k): return {'type':'principled','base_color':color if isinstance(color,dict) else rgb(color),'roughness':rough,'specular':spec,**k}
def light(o,t,w,h,L): return {'type':'rectangle','to_world':T().look_at(origin=o,target=t,up=[0,0,1])@T().scale([w/2,h/2,1]),'emitter':{'type':'area','radiance':{'type':'rgb','value':L}}}
def slats(o,t,n,gap,w,L):
    # 창살 그림자
    M=T().look_at(origin=o,target=t,up=[0,0,1]); return {f'slat{i}':{'type':'rectangle','to_world':M@T().translate([(i-(n-1)/2)*gap,0,0])@T().scale([w/2,L/2,1]),'bsdf':{'type':'twosided','b':{'type':'diffuse','reflectance':{'type':'rgb','value':.02}}}} for i in range(n)}
def stone(col,name,seed=1):
    r=np.random.default_rng(seed); n=np.zeros((1024,1024))
    for s,a in((4,.35),(14,.4),(60,.35),(220,.35)): n+=a*np.asarray(Image.fromarray(r.random((s,s)).astype('f4')).resize((1024,1024),3))
    n=(n-n.mean())/n.std(); c=np.array([int(col[i:i+2],16) for i in(1,3,5)])[None,None]*(1+.028*n[...,None]); im=Image.fromarray(np.clip(c,0,255).astype('u1')); d=ImageDraw.Draw(im)
    for _ in range(260): x,y=r.integers(0,1024,2); e=r.integers(1,5); d.ellipse([x,y,x+e*2,y+e],fill=tuple(int(v*.86) for v in c[y%1024,x%1024]))
    return tex(im.filter(ImageFilter.GaussianBlur(.6)),name)

def cream():
    S={}
    W,H=2400,560; art=Image.new('RGB',(W,H),'#e9f1f8'); d=ImageDraw.Draw(art); m=Image.new('L',(W,H),0); q=ImageDraw.Draw(m)
    for D,col in((d,'#1f3e66'),(q,255)):
        center(D,175,'MOAVER',F('SemiBold',84),col,W,16); center(D,275,'MOISTURE BARRIER CREAM',F('Medium',31),col,W,5); center(D,335,'수분 장벽 크림',F('Medium',34),col,W,3); center(D,425,'50 ml  /  1.69 fl. oz.',F('Regular',24),col,W,1)
    frosted=pr('#dce9f4',.3,.5,spec_trans=0.0,clearcoat=.7,clearcoat_gloss=.92,flatness=.0)
    body=lathe('c_body.ply',[(0,.0),(3.25,.0,.55),(3.42,4.0,.5),(2.9,4.12,.05),(2.9,4.5),(0,4.5)])
    S['body']=shape(body,{'type':'blendbsdf','weight':{**tex(m,'c_m.png'),'raw':True},'a':frosted,'b':pr('#24466f',.4)})
    # 두꺼운 유리 바닥 느낌의 투명 외피
    S['gap']=shape(lathe('c_gap.ply',[(0,4.1),(3.0,4.1),(3.0,4.34),(0,4.34)]),pr('#f4f6f8',.25))
    S['cap']=shape(lathe('c_cap.ply',[(0,4.3),(3.42,4.3,.12),(3.42,6.0,.34),(0,6.0)]),pr('#f7f8fa',.22,.55,clearcoat=.6,clearcoat_gloss=.95))
    S['ring']=shape(lathe('c_ring.ply',[(3.2,4.26),(3.45,4.26,.04),(3.45,4.4,.04),(3.2,4.4)]),{'type':'roughconductor','material':'Ag','alpha':.12})
    # 받침돌
    S['disc']=shape(lathe('c_disc.ply',[(0,-1.5),(5.9,-1.5,.12),(5.9,0,.16),(0,0)],arc=True),pr(stone('#cfd9e4','c_st.png'),.75,.3))
    S['disc2']={**shape(lathe('c_d2.ply',[(0,-1.5),(3.4,-1.5,.1),(3.4,2.6,.14),(0,2.6)],arc=True),pr(stone('#b9c8d8','c_st2.png',4),.75,.3)),'to_world':T().translate([6.6,6.2,0])}
    # 크림 스와치
    def sw(u,v):
        th=u*2*math.pi; r=v; sp=np.sin(th*1+v*13)*.5+.5; h=(1-v**3.2)*(.55+.32*sp*(v>.02))*(1-.25*v)+.55*np.exp(-(v/.2)**2); R=1.55*(1+.09*np.sin(3*th+1)+.05*np.sin(5*th)); return -5.2+R*r*np.cos(th)*1.15,-6.4+R*r*np.sin(th),-1.5+np.maximum(h*.95,.0)
    S['swatch']=shape(grid('c_sw.ply',sw,220,120),{'type':'twosided','b':pr('#fbfaf6',.28,.5,clearcoat=.5,clearcoat_gloss=.8)})
    return S,'#c5d5e6',dict(o=[-3,-52,13.5],t=[.2,-.4,1.75],fov=17.6),-1.5
def tube():
    S={}; H=11.6; W,Hh=2400,1600
    art=Image.new('RGB',(W,Hh),'#fbeee9'); a=np.asarray(art).astype(float); t=np.linspace(0,1,Hh)[:,None,None]; a=a*(1-t)+np.array([244,190,176])*t; art=Image.fromarray(a.astype('u1')); d=ImageDraw.Draw(art); ink='#8a3f35'
    x0=W/2; center(d,470,'MOAVER',F('SemiBold',92),ink,W,16); center(d,590,'DAILY TONE-UP',F('Medium',46),ink,W,6); center(d,650,'SUN CREAM',F('Medium',46),ink,W,6); d.line([x0-60,735,x0+60,735],fill=ink,width=3); center(d,805,'데일리 톤업 선크림',F('Medium',44),ink,W,3); center(d,1010,'SPF 50+  PA++++',F('SemiBold',44),ink,W,2); center(d,1300,'50 ml  /  1.69 fl. oz.',F('Regular',30),ink,W,1)
    def fn(u,v):
        z=2.3+v*H; k=np.clip((v-.02)/.90,0,1); w=2.05+.62*k; dep=2.05*(1-k**1.7)+.07; e=2/(2+1.2*k); th=2*math.pi*(u-.5)-math.pi/2; c,s=np.cos(th),np.sin(th); x=np.sign(c)*np.abs(c)**e*w; y=np.sign(s)*np.abs(s)**(1.0)*dep
        rid=np.where(v>.93,.018*np.sin(z*46),0); return x,y*1.0+np.sign(s)*rid,z
    S['tube']=shape(grid('t_body.ply',fn,420,900,arc=True),{'type':'twosided','b':pr(tex(art,'t_art.png'),.33,.5,clearcoat=.35,clearcoat_gloss=.85)})
    S['cap']=shape(lathe('t_cap.ply',[(0,0),(2.16,0,.14),(2.2,2.3,.12),(1.5,2.36),(0,2.36)]),pr('#fffaf7',.2,.55,clearcoat=.7,clearcoat_gloss=.95))
    S['disc']=shape(lathe('t_disc.ply',[(0,-1.2),(5.2,-1.2,.12),(5.2,0,.16),(0,0)],arc=True),pr(stone('#f0d5c6','t_st.png'),.75,.3))
    S['arch']={**shape(lathe('t_ar.ply',[(0,-1.2),(4.2,-1.2,.1),(4.2,6.2,.15),(0,6.2)],arc=True),pr(stone('#e9bfae','t_st2.png',5),.8,.3)),'to_world':T().translate([-6.6,8,0])}
    return S,'#f3cdbd',dict(o=[3,-70,13],t=[.2,0,6.05],fov=18.6),-1.2
def ampoule():
    S={}; g=dict(int_ior=1.5)
    out=[(0,0),(2.0,0,.38),(2.0,6.1,.95),(.95,6.75,.35),(.95,7.4),(0,7.4)]
    S['glass']=shape(lathe('a_out.ply',out),{'type':'dielectric','int_ior':1.5,'ext_ior':1.0,'specular_transmittance':{'type':'rgb','value':[.93,.66,.30]}})
    S['liq']=shape(lathe('a_liq.ply',[(0,.42),(1.76,.42,.3),(1.76,5.2),(0,5.2)]),{'type':'dielectric','int_ior':1.36,'ext_ior':1.5,'specular_transmittance':{'type':'rgb','value':[.99,.86,.55]}})
    S['air']=shape(lathe('a_air.ply',[(0,5.22),(1.76,5.22),(1.76,5.95,.8),(.7,6.6,.2),(.7,7.38),(0,7.38)]),{'type':'dielectric','int_ior':1.0,'ext_ior':1.5})
    S['pip']=shape(lathe('a_pip.ply',[(0,1.0),(.12,1.0,.05),(.27,1.9,.2),(.27,5.18),(0,5.18)]),{'type':'dielectric','int_ior':1.5,'ext_ior':1.36})
    rid=lambda th:.012*np.sin(th*60)
    S['collar']=shape(lathe('a_col.ply',[(0,7.0),(1.22,7.0,.06),(1.22,8.7,.12),(0,8.7)],seg=720),{'type':'roughconductor','material':'Au','alpha':.13,'specular_reflectance':{'type':'rgb','value':[1.,.9,.84]}})
    S['bulb']=shape(lathe('a_bulb.ply',[(0,8.6),(.86,8.6),(.86,8.95,.1),(.72,9.1,.1),(.70,11.2,.6),(0,11.2)]),pr('#f6f1ea',.42,.45))
    W,H=1500,1100; L=Image.new('RGB',(W,H),'#fffdf8'); d=ImageDraw.Draw(L); ink='#5a3510'
    center(d,250,'MOAVER',F('SemiBold',150),ink,W,24); center(d,405,'VITA GLOW AMPOULE',F('Medium',70),ink,W,7); center(d,510,'비타 글로우 앰플',F('Medium',72),ink,W,5); d.line([W/2-70,620,W/2+70,620],fill='#d98a1f',width=5); center(d,860,'30 ml  /  1.01 fl. oz.',F('Regular',50),ink,W,2)
    def lab(u,v): th=(u-.5)*2.45-math.pi/2; return 2.012*np.cos(th),2.012*np.sin(th),1.15+v*3.6
    S['label']=shape(grid('a_lab.ply',lab,160,4),{'type':'twosided','b':pr(tex(L,'a_lab.png'),.5,.4)})
    S['disc']=shape(lathe('a_disc.ply',[(0,-1.2),(4.6,-1.2,.12),(4.6,0,.16),(0,0)],arc=True),pr(stone('#ead9bd','a_st.png'),.75,.3))
    S['block']={**shape(lathe('a_bl.ply',[(0,-1.2),(3.3,-1.2,.1),(3.3,3.9,.14),(0,3.9)],arc=True),pr(stone('#dcbf92','a_st2.png',6),.8,.3)),'to_world':T().translate([6.2,6.5,0])}
    # 오렌지: 껍질 질감이 있는 구
    r=np.random.default_rng(3)
    n=np.asarray(Image.fromarray(r.random((90,180)).astype('f4')).resize((900,450),3)); n=np.clip(n-.55,0,1)**1.5*.045
    def orange(u,v): 
        th=u*2*math.pi; ph=(v-.5)*math.pi; i=np.clip((v*449).astype(int),0,449); j=(u*899).astype(int)%900; R=2.55*(1-n[i,j]*np.cos(ph)); return -5.0+R*np.cos(th)*np.cos(ph),1.2+R*np.sin(th)*np.cos(ph),1.27+R*.96*np.sin(ph)
    S['orange']=shape(grid('a_or.ply',orange,900,450),pr('#ee7d10',.36,.5))
    def drop(cx,cy,r0):
        return lambda u,v:(cx+r0*np.sin(v*math.pi/2)*np.cos(-u*2*math.pi),cy+r0*np.sin(v*math.pi/2)*np.sin(-u*2*math.pi)*.9,.0+.42*r0*np.cos(v*math.pi/2)+.001)
    for i,(x,y,q) in enumerate(((2.9,-1.9,.5),(3.45,-.8,.24),(2.2,-2.9,.2))): S[f'drop{i}']=shape(grid(f'a_dr{i}.ply',drop(x,y,q),80,40),{'type':'principled','base_color':rgb('#f2a53a'),'roughness':.04,'specular':.6,'clearcoat':1.,'clearcoat_gloss':1.})
    return S,'#f0dcb6',dict(o=[-2.5,-62,12],t=[.1,0,4.75],fov=17.4),-1.2

def render(name,w,h,spp):
    S,bg,c,floor=dict(cream=cream,tube=tube,ampoule=ampoule)[name]()
    key=[-34,-30,44]; tgt=[0,0,3]; k=np.array(tgt)+(np.array(key)-np.array(tgt))*.45
    sc={'type':'scene','integrator':{'type':'aov','aovs':'alb:albedo,nn:sh_normal','i':{'type':'path','max_depth':22,'rr_depth':12}},
        'sensor':{'type':'thinlens','fov':c['fov'],'fov_axis':'x','aperture_radius':.42,'focus_distance':float(np.linalg.norm(np.array(c['o'])-np.array(c['t'])))-1.8,'to_world':T().look_at(origin=c['o'],target=c['t'],up=[0,0,1]),'film':{'type':'hdrfilm','width':w,'height':h,'rfilter':{'type':'box'}},'sampler':{'type':'independent','sample_count':spp}},
        'bg':{**shape(cyc('bg.ply'),{'type':'twosided','b':pr(bg,.85,.2)}),'to_world':T().translate([0,0,floor])},
        'key':light(key,tgt,9.5,9.5,[84,80,74]),'fill':light([42,-24,20],tgt,34,40,[1.7,1.75,1.85]),'top':light([4,6,46],[0,2,0],36,26,[2.6,2.6,2.65]),'front':light([-14,-70,30],tgt,26,26,[1.6,1.6,1.6]),
        'env':{'type':'constant','radiance':{'type':'rgb','value':.16}},**S}
    if name!='ampoule' or 1: sc.update(slats((k+np.array([-2.2,3.5,3.5])).tolist(),tgt,2,7.5,1.5,26))
    scene=mi.load_dict(sc); acc=None; per=64
    for i in range(max(1,spp//per)):
        im=np.array(mi.render(scene,spp=min(per,spp),seed=i)); acc=im if acc is None else acc+im
    acc/=max(1,spp//per); np.save(f'{name}.npy',acc[...,:].astype('f4')); print(name,acc.shape)
if __name__=='__main__': 
    w,h,s=map(int,sys.argv[2:5]); [render(n,w,h,s) for n in sys.argv[1].split(',')]
