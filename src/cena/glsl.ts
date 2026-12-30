// Trechos de shader compartilhados por todo o site.
export const RUIDO = /* glsl */ `
float q2(float x){return x*x;}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
#ifdef ECO
uniform highp sampler3D tRuido;
float ruido(vec3 x){vec3 i=floor(x),f=x-i;return texture(tRuido,(i+f*f*(3.-2.*f)+.5)*.03125).r;}
#else
float ruido(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
#endif
float fbm(vec3 p){return ruido(p)*.55+ruido(p*2.03+7.1)*.3+ruido(p*4.1+3.7)*.15;}
`;

/** Forma da petala. q = (lado -1..1, comprimento 0..1); f = (curvatura, concha, ponta, largura). */
export const PETALA = /* glsl */ `
vec3 petala(vec2 q, vec4 f){
  float v=clamp(q.y,0.,1.), u=q.x;
  float w=f.w*(3.42*pow(max(v,1e-4),.92)*pow(max(1.-v,0.),.84)+.16*(1.-v));
  float a=f.x*v, y, z;
  if(abs(f.x)<.002){y=v;z=0.;}else{y=sin(a)/f.x;z=-(1.-cos(a))/f.x;}
  float s=smoothstep(.5,1.,v);
  float c=-f.y*u*u*w*(.35+.65*v)+f.z*s*s+.012*sin(v*15.+u*4.)*abs(u)*u*(1.-v);
  return vec3(u*w,y,z)+vec3(0.,sin(a),cos(a))*c;
}
vec3 normalPetala(vec2 q, vec4 f){
  q.y=clamp(q.y,.03,.965); q.x*=.96; float e=.025;
  return normalize(cross(petala(q+vec2(e,0),f)-petala(q-vec2(e,0),f), petala(q+vec2(0,e),f)-petala(q-vec2(0,e),f)));
}
`;

/** Luz da petala: difusa macia, luz atravessando, nervuras e brilho de cera. */
export const LUZ_PETALA = /* glsl */ `
uniform vec3 uLuz; uniform vec3 uAmbiente; uniform float uContraluz;
vec3 corPetala(vec2 q, vec3 n, vec3 V, vec3 base, vec3 ponta, float ao){
  float v=q.y, u=q.x;
  vec3 cor=mix(base,ponta,smoothstep(.02,.72,v+abs(u)*.14));
  float fio=abs(sin(u*(16.+5.*v)+sin(v*7.)*.22)); float nerv=smoothstep(.20,.0,fio)*(1.-v*.55)*smoothstep(1.,.82,abs(u));
  float eixo=smoothstep(.05,.0,abs(u))*(1.-v);
  cor*=1.-.13*nerv-.12*eixo; cor=mix(cor,ponta*.80,smoothstep(.86,1.,abs(u))*.35);
  vec3 L=normalize(uLuz); float nl=dot(n,L);
  float dif=pow(clamp(nl*.5+.5,0.,1.),1.45);
  float atr=pow(clamp(dot(-n,L)*.6+.4,0.,1.),2.)*uContraluz*(1.-.45*nerv);
  float fres=pow(1.-clamp(dot(n,V),0.,1.),3.);
  vec3 H=normalize(L+V); float esp=pow(clamp(dot(n,H),0.,1.),34.)*.20;
  vec3 c=cor*(uAmbiente*(.42+.30*n.y)+dif*vec3(1.04,1.,.95))*ao;
  c+=cor*vec3(1.25,.92,.70)*atr*.72*ao+mix(cor,vec3(1.),.55)*fres*.24*ao+vec3(1.,.95,.88)*esp*ao;
  return c;
}
`;
