import numpy as np, gzip, sys, struct
from sdf import *
OUT=sys.argv[1]
def ao(f,p,n):
    a=0
    for h,w in((.04,.25),(.12,.35),(.32,.4)): a=a+w*np.clip(f(p+n*h)/h,0,1)
    return a
def lote(f,p,k=60000): return np.concatenate([f(p[i:i+k]) for i in range(0,len(p),k)])
def octa(n):
    n=n/np.abs(n).sum(-1,keepdims=True); x,y,z=n.T
    ox=np.where(z<0,(1-np.abs(y))*np.where(x>=0,1,-1),x); oy=np.where(z<0,(1-np.abs(x))*np.where(y>=0,1,-1),y)
    return np.clip(np.round(np.stack([ox,oy],-1)*127),-127,127).astype(np.int8)
def grade(ns,lim):  # espacamento variavel: lista (ate, passo)
    g=[lim]; 
    for ate,passo in ns:
        n=max(1,int(np.ceil((ate-g[-1])/passo))); a=g[-1]; g+= [a+(ate-a)*(i+1)/n for i in range(n)]
    return np.array(g)
def redes(f,X,Y,Z):
    G=np.stack(np.meshgrid(X,Y,Z,indexing='ij'),-1); V=lote(f,G.reshape(-1,3)).reshape(G.shape[:3])
    neg=V<0; nx,ny,nz=V.shape
    cs=[(i,j,k) for i in(0,1) for j in(0,1) for k in(0,1)]
    soma=sum(neg[i:nx-1+i,j:ny-1+j,k:nz-1+k].astype(int) for i,j,k in cs); cel=(soma>0)&(soma<8); I=np.argwhere(cel)
    ac=np.zeros((len(I),3)); ct=np.zeros(len(I))
    for a in cs:
        for ax in range(3):
            if a[ax]: continue
            b=list(a); b[ax]=1; ia=I+np.array(a); ib=I+np.array(b); va=V[tuple(ia.T)]; vb=V[tuple(ib.T)]; m=(va<0)!=(vb<0)
            t=(va/(va-vb+1e-12))[:,None]; ac[m]+=(G[tuple(ia.T)]*(1-t)+G[tuple(ib.T)]*t)[m]; ct[m]+=1
    P=ac/ct[:,None]; idx=-np.ones(cel.shape,int); idx[tuple(I.T)]=np.arange(len(I))
    for _ in range(3): P=P-normal(f,P,1e-3)*f(P)[:,None]*.9
    T=[]
    for ax in range(3):
        sl=[slice(1,-1)]*3; sl[ax]=slice(0,-1); a=neg[tuple(sl)]; sl2=list(sl); sl2[ax]=slice(1,None); b=neg[tuple(sl2)]
        for inv,m in((False,a&~b),(True,b&~a)):
            q=np.argwhere(m); o=np.ones(3,int); o[ax]=0; q=q+o; u,v=[(1,2),(2,0),(0,1)][ax]
            eu=np.eye(3,dtype=int)[u]; ev=np.eye(3,dtype=int)[v]
            c=[idx[tuple((q-d).T)] for d in(eu*0,eu,eu+ev,ev)]
            c=np.stack(c,-1); c=c[(c>=0).all(1)]
            if inv: c=c[:,::-1]
            T+= [c[:,[0,1,2]],c[:,[0,2,3]]]
    return P,np.concatenate(T)
def salvar(nome,f,P,T):
    N=normal(f,P,2e-3); A=np.clip(ao(f,P,N),0,1); lo,hi=P.min(0),P.max(0)
    # orientacao
    fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); ruim=(fn*(N[T[:,0]]+N[T[:,1]]+N[T[:,2]])).sum(1)<0; T[ruim]=T[ruim][:,::-1]
    # ordena vertices pelo primeiro uso e triangulos para comprimir melhor
    T=T[np.argsort(T.min(1))]; ordem=np.full(len(P),-1); c=0
    fl=T.reshape(-1); u,i=np.unique(fl,return_index=True); seq=u[np.argsort(i)]; ordem[seq]=np.arange(len(seq)); T=ordem[T]; P,N,A=P[seq],N[seq],A[seq]
    q=np.round((P-lo)/(hi-lo)*8191).astype(np.uint16); dq=np.diff(q.astype(np.int32),axis=0,prepend=0).astype(np.uint16)
    di=np.diff(T.reshape(-1).astype(np.int64),prepend=0); zz=((di<<1)^(di>>63)).astype(np.uint32); assert len(P)<65536 and zz.max()<2**17
    def planos16(a): b=a.astype('<u2').tobytes(); b=np.frombuffer(b,np.uint8); return b[0::2].tobytes()+b[1::2].tobytes()
    zz=np.where(zz>65535,0,zz) if zz.max()>65535 else zz
    corpo=struct.pack('<II6f',len(P),len(T),*lo,*(hi-lo))+planos16(dq.T.reshape(-1))+octa(N).T.tobytes()+np.round(A*255).astype(np.uint8).tobytes()+planos16(zz.astype(np.uint16))
    g=gzip.compress(corpo,9); open(f'{OUT}/{nome}.bin','wb').write(g); print(nome,'vertices',len(P),'triangulos',len(T),'KB',round(len(g)/1024),'maxzz',zz.max())
def quat(X,Y,Z):  # colunas -> quaternion xyzw
    m=np.stack([X,Y,Z],-1); t=m[:,0,0]+m[:,1,1]+m[:,2,2]; q=np.zeros((len(m),4))
    for i in range(len(m)):
        M=m[i]
        if t[i]>0: s=np.sqrt(t[i]+1)*2; q[i]=[(M[2,1]-M[1,2])/s,(M[0,2]-M[2,0])/s,(M[1,0]-M[0,1])/s,s/4]
        else:
            a=int(np.argmax([M[0,0],M[1,1],M[2,2]])); b,c=(a+1)%3,(a+2)%3; s=np.sqrt(max(1e-9,1+M[a,a]-M[b,b]-M[c,c]))*2
            v=[0]*4; v[a]=s/4; v[b]=(M[b,a]+M[a,b])/s; v[c]=(M[c,a]+M[a,c])/s; v[3]=(M[c,b]-M[b,c])/s; q[i]=v
    return q/np.linalg.norm(q,axis=1,keepdims=True)
def nz(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
N629=629; GA=np.pi*(3-np.sqrt(5)); rng=np.random.default_rng(7)
def petalas_rosto():
    # 1) coroa de petalas: espiral de Fibonacci, filtrada por uma linha de cabelo desenhada no perfil
    eixo=nz(np.array([0,.80,-.60])); c0=np.array([0,.40,-.14]); u=np.array([1.,0,0]); v=nz(np.cross(eixo,u)); n1=455
    def candidatos(M):
        i=np.arange(M); t=(i+.5)/M; pol=np.arccos(1-2*t); a=i*GA
        D=np.cos(pol)[:,None]*eixo+np.sin(pol)[:,None]*(np.cos(a)[:,None]*u+np.sin(a)[:,None]*v); r=np.full(M,.55)
        for _ in range(40): r+=rosto(c0+D*r[:,None])*.8
        P=c0+D*r[:,None]; lim=np.interp(P[:,1],[-.62,-.40,-.12,.10,.36,.62,.80,.95],[-.80,-.52,-.20,-.02,.24,.50,.74,2.]); lim=lim-.10*np.clip(1-np.abs(P[:,0])/.25,0,1)*(P[:,1]>.5)
        ok=(P[:,2]<lim)&(P[:,1]>-.60); return P[ok],pol[ok]
    a,b=500,1400
    while a<b:
        m=(a+b)//2
        if len(candidatos(m)[0])<n1: a=m+1
        else: b=m
    P,pol=candidatos(a); P,pol=P[:n1],pol[:n1]; n=normal(rosto,P,4e-3); t=pol/pol.max()
    ponta=nz(eixo-(n@eixo)[:,None]*n); abre=.24+1.02*np.clip(1-t*1.55,0,1)**1.3
    Yd=nz(ponta*np.cos(abre)[:,None]+n*np.sin(abre)[:,None]); s=.235+.40*np.clip(1-t*1.35,0,1)**1.2+.02*rng.random(n1)
    A=(P+n*.004,Yd,n,s)
    # 2) o busto nasce de um lotus aberto: petalas grandes em quatro voltas
    n2=N629-n1; k=np.arange(n2); fila=np.minimum(3,(k*4)//n2); ang=k*GA
    dd=np.stack([np.sin(ang),0*ang,np.cos(ang)],-1); y=np.array([-1.80,-1.90,-2.0,-2.08])[fila]; c=np.stack([0*y,y,0*y-.16],-1); r=np.full(n2,1.3)
    for _ in range(60): r-=np.clip(rosto(c+dd*r[:,None]),-.2,.2)*.7
    r=np.clip(r,.1,1.15); Q=c+dd*r[:,None]; inc=np.array([.42,.72,1.02,1.38])[fila]+.10*(rng.random(n2)-.5)
    fora=dd*np.sin(inc)[:,None]+np.array([0,1.,0])*np.cos(inc)[:,None]; m=dd*np.cos(inc)[:,None]-np.array([0,1.,0])*np.sin(inc)[:,None]; s2=np.array([.44,.58,.70,.78])[fila]*(1+.10*(rng.random(n2)-.5))
    B=(Q-fora*.10,fora,m,s2)
    return [np.concatenate([a,b]) for a,b in zip(A,B)]
def petalas_corpo():
    k=np.arange(N629); t=(k+.5)/N629; h=t**.80       # 0 = peito, 1 = barra
    ys=np.interp(h,[0,.10,.30,.45,1],[.99,.86,.52,.30,-1.02]); R=np.interp(h,[0,.10,.22,.30,.45,.62,.80,1],[.17,.225,.185,.155,.24,.52,.86,1.18])
    ang=k*GA; w=np.interp(h,[0,.3,1],[.72,.80,1]); dd=np.stack([np.sin(ang),0*ang,np.cos(ang)],-1)
    P=np.stack([np.sin(ang)*R,ys,np.cos(ang)*R*w-.02],-1); e=1e-3; dR=(np.interp(h+e,[0,.10,.22,.30,.45,.62,.80,1],[.17,.225,.185,.155,.24,.52,.86,1.18])-R)/e; dy=(np.interp(h+e,[0,.10,.30,.45,1],[.99,.86,.52,.30,-1.02])-ys)/e
    tang=nz(dd*np.maximum(dR,-.2)[:,None]+np.array([0,1,0])*dy[:,None]); n=nz(dd*(-dy)[:,None]+np.array([0,1.,0])*dR[:,None]); 
    ab=np.interp(h,[0,.4,.8,1],[.16,.22,.34,.50]); Yd=nz(tang*np.cos(ab)[:,None]+n*np.sin(ab)[:,None]); s=np.interp(h,[0,.3,.45,.7,1],[.15,.15,.24,.42,.56])*(1+.10*(rng.random(N629)-.5))
    return P,Yd,n,s
def salvar_petalas(nome,P,Y,Z,s):
    Y=nz(Y); Z=nz(Z-(Z*Y).sum(1)[:,None]*Y); X=np.cross(Y,Z); q=quat(X,Y,Z); a=np.concatenate([P,s[:,None],q],1)
    # ordem: de baixo para cima com ruido, para a montagem correr como onda
    a=a[np.argsort(a[:,1]+rng.normal(0,.12,len(a)))]; assert a.shape==(629,8) and np.isfinite(a).all(); return a.astype(np.float32)
if __name__=='__main__':
    qual=sys.argv[2]
    if qual=='rosto':
        x=grade([(-.50,.055),(-.28,.026),(.28,.0195),(.50,.026),(1.22,.055)],-1.22); y=grade([(-.62,.055),(.24,.0165),(.42,.035),(1.30,.065)],-2.12); z=grade([(.40,.062),(.94,.0185)],-1.12)
        P,T=redes(rosto,x,y,z); salvar('rosto',rosto,P,T)
    if qual=='corpo':
        x=grade([(.80,.0215)],-.80); y=grade([(.95,.045),(1.95,.021),(2.52,.021)],-2.32); z=grade([(.36,.024)],-.40)
        P,T=redes(corpo,x,y,z); salvar('corpo',corpo,P,T)
    if qual=='petalas':
        a=np.stack([salvar_petalas('r',*petalas_rosto()),salvar_petalas('c',*petalas_corpo())]); b=np.round(a*4096).clip(-32768,32767).astype('<i2')
        g=gzip.compress(b.tobytes(),9); open(f'{OUT}/petalas.bin','wb').write(g); print('petalas',a.shape,'KB',round(len(g)/1024,1)); np.save('petalas.npy',a)
