// Passe final: mistura a cena com o ceu colorido e com a agua vista em corte.
// Tudo abaixo da linha-d'agua e refratado; tocar na tela cria ondas; a cor nova sobe como nivel de agua.
import * as T from 'three';
import { RUIDO } from './glsl';

export class PasseAgua {
  readonly alvo: T.WebGLRenderTarget;
  readonly malha: T.Mesh;
  readonly u = {
    tCena: { value: null as T.Texture | null }, uAsp: { value: 1 }, uPx: { value: 1 / 900 }, uTempo: { value: 0 }, uLinha: { value: -1 }, uOnda: { value: 1 },
    uA0: { value: new T.Color() }, uB0: { value: new T.Color() }, uA1: { value: new T.Color() }, uB1: { value: new T.Color() }, uSobe: { value: 0 },
    uF0: { value: new T.Color('#a8370f') }, uF1: { value: new T.Color('#23070d') }, uHalo: { value: new T.Vector3(0.5, 0.55, 1.0) },
    uToques: { value: [0, 1, 2].map(() => new T.Vector4(0, 0, -99, 0)) }, uGrao: { value: 0.022 }, uVeu: { value: 0 }, uProf: { value: 0 }, uFundo: { value: 0 },
  };
  private cena = new T.Scene(); private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private n = 0;
  constructor(amostras: number, tipo: T.TextureDataType = T.HalfFloatType) {
    this.alvo = new T.WebGLRenderTarget(4, 4, { samples: amostras, type: tipo, depthBuffer: true });
    this.u.tCena.value = this.alvo.texture;
    const tri = new T.BufferGeometry();
    tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const m = this.malha = new T.Mesh(tri, new T.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: /* glsl */ `
        uniform sampler2D tCena; uniform float uAsp,uPx,uTempo,uLinha,uOnda,uSobe,uGrao,uVeu,uFundo,uProf; uniform vec3 uA0,uB0,uA1,uB1,uF0,uF1,uHalo; uniform vec4 uToques[3]; varying vec2 vU; ${RUIDO}
        vec3 tom(vec3 x){vec3 y=max(x-.72,0.);return min(x,vec3(.72))+y/(1.+y*2.6);}
        float ondas(float x){float o=.0062*sin(x*7.3+uTempo*1.05)+.0040*sin(x*17.-uTempo*1.55)+.0016*sin(x*41.+uTempo*2.3);
          for(int i=0;i<3;i++){float dt=uTempo-uToques[i].z; if(dt>0.&&dt<3.5){float d=abs(x-uToques[i].x*uAsp); o+=uToques[i].w*.020*sin(d*34.-dt*13.)*exp(-d*3.2)*exp(-dt*1.5)*smoothstep(0.,.05,dt);}}
          return o*uOnda;}
        void main(){
          vec2 uv=vU; float x=uv.x*uAsp;
          for(int i=0;i<3;i++){float dt=uTempo-uToques[i].z; if(dt>0.&&dt<2.2){vec2 d=vec2(x,uv.y)-vec2(uToques[i].x*uAsp,uToques[i].y); float r=length(d); float an=exp(-q2((r-dt*.42)*15.))*exp(-dt*2.1); uv+=normalize(d+1e-4)*an*.011*uToques[i].w;}}
          vec2 h=(uv-uHalo.xy)*vec2(uAsp,1.); float hd=smoothstep(0.,uHalo.z,length(h));
          vec3 ceu=mix(uA0,uB0,hd);
          if(uSobe>.001){ float nv=uSobe*1.24-.12; float ond=.026*sin(x*5.+uTempo*1.4+uSobe*7.)+.013*sin(x*13.-uTempo*2.1); float d=uv.y-nv-ond*sin(3.1416*uSobe); 
            vec3 c1=mix(uA1,uB1,hd); ceu=mix(c1,ceu,smoothstep(-uPx,uPx,d)); ceu+=vec3(.10)*smoothstep(uPx*5.,0.,abs(d))*step(uSobe,.999)*.8; }
          float linha=uLinha+ondas(x), d=uv.y-linha; vec3 cor;
          if(d>0.||uLinha<-.5){ vec4 c=texture2D(tCena,uv); cor=ceu*(1.-c.a)+tom(c.rgb);
            if(uLinha>-.5){ cor*=1.-.10*smoothstep(uPx*22.,0.,d); }
          } else {
            float pr=-d; float am=smoothstep(0.,.05,pr);
            vec2 r=uv+vec2(sin(uv.y*44.+uTempo*1.25+sin(uv.x*9.+uTempo*.6)*1.7)*.0050,sin(uv.x*23.*uAsp+uTempo*1.1)*.0026)*am*(1.-.55*uFundo);
            r.y=mix(r.y,linha+(r.y-linha)*.90,1.-uFundo);
            vec4 c=texture2D(tCena,r); 
            vec3 ag=mix(uF0,uF1,smoothstep(0.,.62,pr)); vec3 ag2=mix(uF0*mix(1.15,.42,uProf),uF1,smoothstep(-.05,1.05,(1.-uv.y)*.72+uProf*.42+.16*length((uv-vec2(.70,.9))*vec2(uAsp*.6,1.)))); ag=mix(ag,ag2,uFundo);
            float lx=(uv.x-.5)*uAsp/(1.+pr*.9)+pr*.22; 
            #ifdef ECO
            float raio=fbm(vec3(lx*5.5,uTempo*.07,2.))*.75+ruido(vec3(lx*15.,uTempo*.12,7.))*.25;
            #else
            float raio=fbm(vec3(lx*5.5,uTempo*.07,2.))*.7+fbm(vec3(lx*15.,uTempo*.12,7.))*.3;
            #endif
            ag+=uF0*vec3(1.35,1.,.9)*pow(clamp(raio*1.55-.42,0.,1.),2.)*exp(-pr*1.5)*(1.-uFundo)*1.1;
            if(uFundo>.01){ float an=(uv.x-.66)*uAsp/(1.32-uv.y); float fx=pow(clamp((fbm(vec3(an*4.2,uTempo*.05,3.))*.65+fbm(vec3(an*13.,uTempo*.08,8.))*.35)*1.9-.72,0.,1.),1.6); ag+=vec3(1.,.46,.20)*fx*exp(-an*an*.9)*smoothstep(-.35,1.,uv.y)*(1.-.62*uProf)*.42*uFundo; }
            vec3 cc=tom(c.rgb); float nevoa=.30*(1.-uFundo)+.10; cc=mix(cc,ag*c.a,nevoa); cor=ag*(1.-c.a)+cc*mix(vec3(1.),vec3(.98,.80,.74),1.-uFundo);
            vec4 m=texture2D(tCena,vec2(r.x+sin(uv.y*90.+uTempo*2.)*.006,linha+pr*1.05)); cor+=(tom(m.rgb)+uB0*(1.-m.a)*.35)*.34*exp(-pr*19.)*(1.-uFundo);
            cor+=vec3(1.,.86,.72)*smoothstep(uPx*3.2,0.,pr)*.62; cor-=.10*smoothstep(uPx*9.,uPx*3.,pr)*step(uPx*3.,pr);
          }
          vec2 q=vU-.5; cor*=1.-dot(q,q)*.16;
          cor=mix(cor,uB1,uVeu);
          gl_FragColor=vec4(cor,1.);
          #include <colorspace_fragment>
          gl_FragColor.rgb+=(h31(vec3(gl_FragCoord.xy,fract(uTempo)*60.))-.5)*uGrao;
        }`,
    }));
    m.frustumCulled = false; this.cena.add(m);
  }
  tamanho(w: number, h: number): void { this.alvo.setSize(w, h); this.u.uAsp.value = w / h; this.u.uPx.value = 1 / h; }
  /** Suavizacao das bordas. Trocar recria o alvo; o programa continua o mesmo. */
  amostras(n: number): void { if (this.alvo.samples === n) return; this.alvo.samples = n; this.alvo.dispose(); }
  tocar(x: number, y: number, forca = 1): void { this.u.uToques.value[this.n++ % 3].set(x, y, this.u.uTempo.value, forca); }
  /** Compila sem travar, no alvo em que sera desenhado: a tela. */
  async preparar(r: T.WebGLRenderer): Promise<void> { r.setRenderTarget(null); await r.compileAsync(this.cena, this.cam); }
  desenhar(r: T.WebGLRenderer): void { r.setRenderTarget(null); r.render(this.cena, this.cam); }
}
