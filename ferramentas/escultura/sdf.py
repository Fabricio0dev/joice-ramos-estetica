import numpy as np
def L(p): return np.sqrt((p*p).sum(-1))
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def ell(p,c,r):
    q=p-np.array(c,float); r=np.array(r,float); k0=L(q/r); k1=L(q/(r*r)); return k0*(k0-1)/np.maximum(k1,1e-6)
def sph(p,c,r): return L(p-np.array(c,float))-r
def cap(p,a,b,ra,rb):
    a=np.array(a,float); b=np.array(b,float); pa=p-a; ba=b-a
    h=np.clip((pa@ba)/(ba@ba),0,1); return L(pa-h[...,None]*ba)-(ra+(rb-ra)*h)
def rotx(p,a,c=(0,0,0)):
    c=np.array(c,float); q=p-c; s,co=np.sin(a),np.cos(a); y=q[...,1]*co-q[...,2]*s; z=q[...,1]*s+q[...,2]*co
    return np.stack([q[...,0],y,z],-1)+c
# rosto olhando para +z, simetrico em x. altura do cranio ~2
def arco(p,x0,y0,z0,x1,ym,zm,x2,y2,z2,r0,r1,n=5):
    # curva quadratica como cadeia de capsulas
    t=np.linspace(0,1,n+1); A=np.array([x0,y0,z0]);B=np.array([x1,ym,zm]);C=np.array([x2,y2,z2])
    q=[(1-u)**2*A+2*u*(1-u)*B+u*u*C for u in t]; d=None
    for i in range(n):
        ra=r0+(r1-r0)*t[i]; rb=r0+(r1-r0)*t[i+1]; e=cap(p,q[i],q[i+1],ra,rb); d=e if d is None else np.minimum(d,e)
    return d
def rosto(p):
    s=p.copy(); s[...,0]=np.sqrt(p[...,0]**2+1e-6)
    d=ell(p,(0,.42,-.15),(.70,.80,.86))                 # cranio
    d=smin(d,ell(p,(0,-.06,.20),(.50,.70,.555)),.26)    # massa da face
    d=smin(d,ell(p,(0,-.585,.470),(.170,.165,.205)),.25) # queixo
    d=smin(d,ell(s,(.29,-.090,.430),(.170,.140,.185)),.22) # macas
    d=smin(d,cap(s,(.33,-.30,.05),(.10,-.62,.38),.15,.13),.26) # mandibula
    d=smin(d,ell(s,(.235,-.30,.40),(.20,.22,.20)),.22) # bochecha
    d=smax(d,-ell(s,(.262,.100,.905),(.180,.105,.225)),.20)  # orbitas suaves
    d=smin(d,ell(p,(0,.235,.600),(.13,.12,.100)),.14)
    d=smin(d,arco(s,.115,.232,.672,.25,.300,.640,.405,.200,.470,.016,.012),.13) # sobrancelha
    d=smin(d,ell(s,(.258,.075,.560),(.150,.108,.128)),.05) # palpebra
    d=smax(d,-arco(s,.140,.040,.680,.262,-.030,.735,.392,.048,.590,.007,.006),.022) # linha dos cilios
    d=smax(d,-arco(s,.145,.122,.690,.262,.186,.715,.390,.118,.585,.003,.003),.030) # dobra
    d=smin(d,arco(p,0,.215,.685,0,.04,.742,0,-.130,.832,.030,.034),.095) # nariz
    d=smin(d,ell(p,(0,-.140,.824),(.048,.045,.050)),.065)
    d=smin(d,ell(s,(.058,-.160,.768),(.037,.034,.055)),.045)
    d=smax(d,-ell(s,(.030,-.196,.792),(.017,.013,.030)),.022)
    d=smin(d,ell(p,(0,-.350,.640),(.17,.110,.105)),.13)  # base da boca
    d=smin(d,arco(s,0,-.316,.772,.075,-.292,.772,.178,-.350,.676,.027,.006),.026) # labio sup.
    d=smin(d,arco(s,0,-.392,.760,.085,-.396,.750,.170,-.352,.676,.039,.006),.028) # labio inf.
    d=smax(d,-arco(s,0,-.349,.806,.080,-.344,.790,.196,-.340,.690,.006,.005),.014) # linha da boca
    d=smax(d,-ell(p,(0,-.245,.790),(.018,.040,.026)),.035) # filtro
    d=smax(d,-ell(p,(0,-.470,.770),(.12,.026,.050)),.06)
    d=smin(d,cap(p,(0,-.40,-.20),(0,-1.30,-.24),.285,.275),.16) # pescoco
    d=smin(d,cap(s,(.30,-.55,-.12),(.05,-1.36,.05),.07,.055),.14) # musculo do pescoco
    d=smin(d,cap(s,(0,-1.62,-.26),(.80,-1.86,-.28),.30,.26),.34) # ombros
    d=smin(d,ell(p,(0,-1.95,-.10),(.72,.46,.36)),.24)
    d=smin(d,arco(s,.07,-1.475,.085,.30,-1.49,.10,.66,-1.545,-.06,.026,.018),.07) # clavicula
    c=ell(p,(0,-1.02,-.12),(1.16,1.18,1.0)); c=np.where(p[...,1]>-1.05,-5.,c); d=smax(d,c,.05)
    return d
def corpo(p):
    s=p.copy(); s[...,0]=np.sqrt(p[...,0]**2+1e-6); f=.245
    # cabeca levemente erguida, com coque
    h=(p-np.array([0,1.47,.0])); c0,s0=np.cos(-.16),np.sin(-.16)
    hh=np.stack([h[...,0],h[...,1]*c0-h[...,2]*s0,h[...,1]*s0+h[...,2]*c0],-1)
    d=rosto_leve(hh/f)*f
    d=smin(d,cap(p,(0,1.36,-.045),(0,1.08,-.05),.070,.076),.05)
    d=smin(d,cap(s,(0,1.05,-.05),(.255,1.045,-.05),.105,.072),.07)
    d=smin(d,ell(p,(0,.80,-.02),(.215,.32,.150)),.09)
    d=smin(d,ell(p,(0,.42,-.02),(.148,.30,.115)),.10)
    d=smin(d,ell(p,(0,.06,-.03),(.225,.24,.170)),.12)
    # bracos em arco acima da cabeca
    d=smin(d,arco(s,.275,1.055,-.05,.70,1.35,.04,.575,1.86,.04,.068,.050,8),.05)
    d=smin(d,arco(s,.575,1.86,.04,.50,2.26,.04,.150,2.42,.05,.050,.026,8),.03)
    d=smin(d,arco(s,.150,2.42,.05,.09,2.455,.06,.030,2.44,.075,.028,.010,4),.02)
    # pernas unidas, na ponta dos pes
    d=smin(d,cap(s,(.095,-.02,-.02),(.060,-1.02,.0),.125,.070),.06)
    d=smin(d,cap(s,(.060,-1.02,.0),(.045,-1.92,-.02),.072,.036),.03)
    d=smin(d,cap(s,(.045,-1.92,-.02),(.036,-2.26,.045),.038,.014),.03)
    return d
def rosto_leve(p):
    s=p.copy(); s[...,0]=np.sqrt(p[...,0]**2+1e-6)
    d=ell(p,(0,.42,-.15),(.70,.80,.86)); d=smin(d,ell(p,(0,-.06,.20),(.50,.70,.555)),.26)
    d=smin(d,ell(p,(0,-.60,.435),(.175,.170,.215)),.27); d=smax(d,-ell(s,(.262,.100,.905),(.180,.105,.225)),.20)
    d=smin(d,arco(p,0,.215,.672,0,.03,.715,0,-.135,.850,.032,.045,3),.10); d=smin(d,ell(p,(0,-.350,.655),(.17,.10,.115)),.10)
    return smin(d,sph(p,(0,.95,-.80),.36),.08)
def normal(f,p,e=2e-3):
    n=np.zeros_like(p)
    for i in range(3):
        dp=np.zeros(3); dp[i]=e; n[...,i]=f(p+dp)-f(p-dp)
    return n/np.maximum(L(n)[...,None],1e-9)
def render(f,ang,w=300,h=400,centro=(0,-.35,0),dist=7.,fov=.5,elev=0.):
    y,x=np.mgrid[0:h,0:w]; u=(x-w/2)/h; v=-(y-h/2)/h
    c,s=np.cos(ang),np.sin(ang); ce,se=np.cos(elev),np.sin(elev)
    fw=-np.array([s*ce,se,c*ce]); rt=np.array([c,0,-s]); upv=np.cross(rt,fw)
    ro=np.array(centro)-fw*dist
    rd=fw+(u[...,None]*rt+v[...,None]*upv)*fov*1.0; rd/=L(rd)[...,None]
    t=np.full((h,w),dist-3.2); act=np.ones((h,w),bool)
    for i in range(70):
        P=ro+rd[act]*t[act][:,None]; dd=f(P); t[act]+=dd*.85
        idx=np.argwhere(act); done=(np.abs(dd)<8e-4)|(t[act]>dist+4); act[tuple(idx[done].T)]=False
        if not act.any(): break
    hit=t<dist+3.8; img=np.zeros((h,w,3))+np.array([.93,.42,.2])
    P=ro+rd[hit]*t[hit][:,None]; n=normal(f,P)
    l1=np.array([.55,.6,.6]); l1=l1/np.linalg.norm(l1); l1=l1[0]*rt+l1[1]*np.array([0,1,0])-l1[2]*fw
    dif=np.clip(n@l1,0,1); amb=.5+.5*n[:,1]; ao=np.clip(f(P+n*.12)/.12,0,1)*.5+.5
    col=(dif*.85+amb*.28)*ao; img[hit]=np.clip(col,0,1)[:,None]**(1/1.8)*np.array([1,.98,.95])
    return (img*255).astype(np.uint8)
