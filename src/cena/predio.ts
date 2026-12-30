// A clinica em miniatura: fachada laranja, porta de vidro e recepcao, desenhadas a partir do que se ve da rua.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RUIDO } from './glsl';
import { desenharMarca } from './marca';
import { folhagem } from './petalas';

const LISO = 0, REBOCO = 1, VIDRO = 2, RIPA = 3, MADEIRA = 4, PISO = 5, JARDIM = 6, LED = 7, RUA = 8, PLACA = 9, PAINEL = 10, PEDRA = 11;
type V3 = [number, number, number];
const cor = (h: string): V3 => { const c = new T.Color(h); return [c.r, c.g, c.b]; };

class Obra {
  p: number[] = []; n: number[] = []; uv: number[] = []; t: number[] = []; c: number[] = []; o: number[] = []; g: number[] = [];
  caixa(a: V3, b: V3, tipo: number, c: V3, ordem = 0, luz = 0): void {
    const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    for (let e = 0; e < 3; e++) for (const s of [1, -1]) {
      const u = (e + 1) % 3, v = (e + 2) % 3, q: V3[] = [];
      for (const [i, j] of s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] : [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const k: V3 = [0, 0, 0]; k[e] = s > 0 ? b[e] : a[e]; k[u] = i ? b[u] : a[u]; k[v] = j ? b[v] : a[v]; q.push(k); }
      for (const k of q) { this.p.push(...k); const nn: V3 = [0, 0, 0]; nn[e] = s; this.n.push(...nn); this.uv.push((k[0] - a[0]) / (b[0] - a[0] || 1), (k[1] - a[1]) / (b[1] - a[1] || 1)); this.t.push(tipo); this.c.push(...c); this.o.push(ordem, luz); this.g.push(...m); }
    }
  }
  juntar(geo: T.BufferGeometry, tipo: number, c: V3, ordem = 0, luz = 0): void {
    const g = geo.index ? geo.toNonIndexed() : geo; g.computeBoundingBox(); const m = g.boundingBox!.getCenter(new T.Vector3()); const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { this.p.push(p.getX(i), p.getY(i), p.getZ(i)); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); this.uv.push(0, 0); this.t.push(tipo); this.c.push(...c); this.o.push(ordem, luz); this.g.push(m.x, m.y, m.z); }
  }
  geometria(): T.BufferGeometry {
    const g = new T.BufferGeometry(), a = (k: string, v: number[], n: number) => g.setAttribute(k, new T.Float32BufferAttribute(v, n));
    a('position', this.p, 3); a('normal', this.n, 3); a('uv', this.uv, 2); a('aTipo', this.t, 1); a('aCor', this.c, 3); a('aOrdem', this.o, 2); a('aCentro', this.g, 3); return g;
  }
}

const FUNDO = -6.5, ALT = 3.1, LX = 3.5;
/** Linhas de luz da recepcao: acendem em sequencia conforme a camera entra. */
const LUZES: [V3, V3, number][] = [
  [[1.02, 0.12, FUNDO + 0.07], [1.02, 3.0, FUNDO + 0.07], 1], [[1.92, 0.12, FUNDO + 0.07], [1.92, 3.0, FUNDO + 0.07], 1], [[2.82, 0.12, FUNDO + 0.07], [2.82, 3.0, FUNDO + 0.07], 1],
  [[-2.5, ALT - 0.02, -5.2], [2.5, ALT - 0.02, -5.2], 1.25], [[-2.5, ALT - 0.02, -5.2], [-2.5, ALT - 0.02, -0.9], 1], [[2.5, ALT - 0.02, -5.2], [2.5, ALT - 0.02, -0.9], 1],
  [[-1.5, 2.95, FUNDO + 0.45], [0.2, 2.95, FUNDO + 0.45], 0.85],
];

export class Predio {
  readonly grupo = new T.Group();
  readonly u = {
    uMontar: { value: 0 }, uPorta: { value: 0 }, uAcesa: { value: LUZES.map(() => 0) }, uLa: { value: LUZES.map((l) => new T.Vector3(...l[0])) }, uLb: { value: LUZES.map((l) => new T.Vector3(...l[1])) }, uForca: { value: LUZES.map((l) => l[2]) },
    tPlaca: { value: null as T.Texture | null }, tPainel: { value: null as T.Texture | null }, uTempo: { value: 0 }, uCeu: { value: new T.Color('#dfe8ea') }, uDia: { value: 1 },
  };
  constructor() {
    const o = new Obra(), LAR = cor('#ee6229'), BR = cor('#f4f1ec'), PRETO = cor('#17171a'), CREME = cor('#efe6d8'), PE = cor('#7c4322'), W = cor('#ffffff');
    // Fachada: porta em x -1.25..1.25; o predio e assimetrico, como o verdadeiro.
    const E = -5.1, D = 6.7;
    o.caixa([E, 0, -0.3], [-1.5, 3.3, 0], REBOCO, LAR, 0.05); o.caixa([1.5, 0, -0.3], [D, 3.3, 0], REBOCO, LAR, 0.12); o.caixa([-1.5, 2.95, -0.3], [1.5, 3.3, 0], REBOCO, LAR, 0.3);
    o.caixa([E, 3.3, -0.3], [E + 0.42, 5.7, 0], REBOCO, LAR, 0.34); o.caixa([D - 0.42, 3.3, -0.3], [D, 5.7, 0], REBOCO, LAR, 0.38); o.caixa([E, 5.7, -0.3], [D, 6.25, 0], REBOCO, LAR, 0.62);
    o.caixa([E - 0.22, 6.25, -0.5], [D + 0.22, 6.55, 0.62], REBOCO, LAR, 0.74);
    const vi = (D - E - 0.84) / 10; for (let i = 0; i < 10; i++) { const x = E + 0.42 + i * vi; o.caixa([x + 0.02, 3.34, -0.16], [x + vi - 0.02, 5.68, -0.1], VIDRO, PRETO, 0.42 + i * 0.02); o.caixa([x - 0.02, 3.3, -0.12], [x + 0.02, 5.7, -0.05], LISO, PRETO, 0.44 + i * 0.02); }
    for (let i = 0; i < 5; i++) o.caixa([E + 1.1 + i * 2.4, 6.235, 0.18], [E + 1.4 + i * 2.4, 6.252, 0.4], LED, cor('#fff3dc'), 0.8, 3);
    // Porta, molduras e portoes
    for (const [a, b, h] of [[-1.5, -1.25, 2.95], [1.25, 1.5, 2.95]] as V3[]) o.caixa([a, 0, -0.34], [b, h, 0.07], LISO, BR, 0.26);
    o.caixa([-1.5, 2.72, -0.34], [1.5, 2.95, 0.07], LISO, BR, 0.32);
    for (const [a, b, od] of [[-4.75, -1.85, 0.2], [3.0, 6.3, 0.24]] as V3[]) {
      o.caixa([a, 0, -0.1], [a + 0.24, 2.95, 0.07], LISO, BR, od); o.caixa([b - 0.24, 0, -0.1], [b, 2.95, 0.07], LISO, BR, od); o.caixa([a, 2.72, -0.1], [b, 2.95, 0.07], LISO, BR, od + 0.04);
      const n = 19, l = (b - a - 0.48) / n; for (let i = 0; i < n; i++) o.caixa([a + 0.24 + i * l, 0.02, 0.012], [a + 0.24 + (i + 0.82) * l, 2.72, 0.05], LISO, PRETO, od + 0.03 + i * 0.004);
      o.caixa([a + 0.24, 0.02, -0.06], [b - 0.24, 2.72, 0.012], LISO, cor('#0b0b0c'), od);
    }
    o.caixa([-2.15, 3.02, 0.0], [2.35, 4.12, 0.55], LISO, BR, 0.84); o.caixa([-2.12, 3.05, 0.55], [2.32, 4.09, 0.556], PLACA, W, 0.84);
    // Calcada e rua
    o.caixa([-30, -0.06, -0.3], [30, 0, 3.0], RUA, cor('#a9a7a6'), 0); o.caixa([-30, -0.16, 3.0], [30, 0.0, 3.18], RUA, cor('#e9e6e1'), 0); o.caixa([-30, -0.2, 3.18], [30, -0.14, 26], RUA, cor('#77716f'), 0);
    // Recepcao
    o.caixa([-LX, -0.05, FUNDO], [LX, 0.004, -0.3], PISO, W, 0); o.caixa([-LX, ALT, FUNDO], [LX, ALT + 0.1, -0.3], LISO, cor('#f3eee8'), 0); o.caixa([-LX - 0.1, 0, FUNDO], [-LX, ALT, -0.3], LISO, cor('#f1ebe4'), 0); o.caixa([LX, 0, FUNDO], [LX + 0.1, ALT, -0.3], REBOCO, cor('#ef7434'), 0);
    o.caixa([-LX, 0, FUNDO - 0.1], [-2.25, ALT, FUNDO + 0.02], JARDIM, cor('#2f6a35'), 0); o.caixa([-2.25, 0, FUNDO - 0.1], [0.98, ALT, FUNDO + 0.04], PAINEL, W, 0); o.caixa([0.98, 0, FUNDO - 0.1], [LX, ALT, FUNDO + 0.03], RIPA, W, 0);
    LUZES.forEach(([a, b], i) => { if (i === 6) return; const g = 0.022; o.caixa([Math.min(a[0], b[0]) - g, Math.min(a[1], b[1]) - (i > 2 ? 0.01 : 0), Math.min(a[2], b[2]) - g], [Math.max(a[0], b[0]) + g, Math.max(a[1], b[1]) + (i > 2 ? 0.02 : 0), Math.max(a[2], b[2]) + g], LED, cor('#ffeccf'), 0, i); });
    for (const x of [-1.72, -0.62, 1.05, 2.15]) this.cadeira(o, x, -5.55, CREME, PE);
    o.juntar(new T.CylinderGeometry(0.27, 0.27, 0.035, 36).translate(0.21, 0.56, -5.45), LISO, cor('#f8f5f0'), 0); o.juntar(new T.CylinderGeometry(0.014, 0.014, 0.55, 8).translate(0.21, 0.28, -5.45), LISO, cor('#c9a067'), 0); o.juntar(new T.TorusGeometry(0.19, 0.012, 8, 32).rotateX(Math.PI / 2).translate(0.21, 0.02, -5.45), LISO, cor('#c9a067'), 0);
    o.juntar(new T.CylinderGeometry(0.62, 0.62, 1.08, 40, 1, false, Math.PI, Math.PI).translate(LX - 0.05, 0.54, -2.7), PEDRA, W, 0); o.caixa([LX - 0.68, 0, -2.7], [LX, 1.08, -1.0], PEDRA, W, 0);
    for (let i = 0; i < 3; i++) o.juntar(new T.SphereGeometry(0.12, 24, 16).translate(LX - 0.9 + i * 0.26, 2.32 - i * 0.12, -3.1 - i * 0.28), LED, cor('#fff1dc'), 0, 5);
    // Vaso da entrada
    const vaso = new T.LatheGeometry([[0, 0], [0.24, 0], [0.30, 0.1], [0.38, 0.34], [0.43, 0.5], [0.40, 0.52], [0.34, 0.48], [0, 0.46]].map(([x, y]) => new T.Vector2(x, y)), 28); vaso.computeVertexNormals(); o.juntar(vaso.translate(-2.35, 0, 0.75), LISO, cor('#d9cfc0'), 0.55);

    const mat = new T.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG });
    const m = new T.Mesh(o.geometria(), mat); m.frustumCulled = false; this.grupo.add(m);
    // Folhas da porta de vidro (deslizam)
    for (const s of [-1, 1]) {
      const p = new Obra(); p.caixa([s < 0 ? -1.25 : 0.01, 0.03, -0.2], [s < 0 ? -0.01 : 1.25, 2.72, -0.16], VIDRO, PRETO, 0.3); p.caixa([s < 0 ? -0.1 : 0.06, 0.95, -0.15], [s < 0 ? -0.06 : 0.1, 1.55, -0.11], LISO, cor('#c9c9c9'), 0.3);
      const f = new T.Mesh(p.geometria(), mat); f.frustumCulled = false; f.name = s < 0 ? 'e' : 'd'; this.grupo.add(f);
    }
    const lista: { p: V3; az: number; inc: number; tam: number; forma: V3; larg: number; cor: string }[] = [];
    for (let i = 0; i < 26; i++) lista.push({ p: [-2.35, 0.46, 0.75], az: i * 2.4, inc: 0.12 + (i / 26) * 0.95, tam: 0.95 + 0.35 * Math.sin(i * 3.3), forma: [-1.0 - 0.4 * Math.sin(i), 0.25, 0], larg: 0.055, cor: i % 3 ? '#4f8f3a' : '#79b04a' });
    const palma = folhagem(lista); palma.name = 'palma'; this.grupo.add(palma);
  }
  private cadeira(o: Obra, x: number, z: number, c: V3, pe: V3): void {
    const l = 0.44, bloco = (a: V3, b: V3, r: number) => o.juntar(new RoundedBoxGeometry(b[0] - a[0], b[1] - a[1], b[2] - a[2], 3, r).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), LISO, c);
    bloco([x - l + 0.05, 0.31, z - 0.34], [x + l - 0.05, 0.42, z + 0.34], 0.03); bloco([x - l + 0.07, 0.40, z - 0.28], [x + l - 0.07, 0.54, z + 0.37], 0.06); bloco([x - l + 0.03, 0.42, z - 0.46], [x + l - 0.03, 1.0, z - 0.26], 0.085);
    for (const s of [-1, 1]) { bloco([x + s * l - 0.075, 0.30, z - 0.42], [x + s * l + 0.075, 0.72, z + 0.37], 0.07); for (const q of [-0.33, 0.3]) o.juntar(new T.CylinderGeometry(0.026, 0.015, 0.32, 10).translate(x + s * (l - 0.04), 0.16, z + q), LISO, pe); }
  }
  texturas(aniso: number, novaTela: () => HTMLCanvasElement): void {
    const tx = (w: number, h: number, f: (c: CanvasRenderingContext2D) => void) => { const cv = novaTela(); cv.width = w; cv.height = h; f(cv.getContext('2d') as CanvasRenderingContext2D); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t; };
    this.u.tPlaca.value = tx(1024, 240, (c) => { c.fillStyle = '#f7f4ef'; c.fillRect(0, 0, 1024, 240); const g = c.createLinearGradient(0, 30, 0, 210); g.addColorStop(0, '#f08a24'); g.addColorStop(1, '#7a3410'); desenharMarca(c, 34, 26, 250, g as unknown as string, 3.6); c.fillStyle = g; c.textBaseline = 'middle'; c.font = '560 98px Kalnia'; c.fillText('Estética e Saúde', 306, 112, 690); c.font = '520 34px Commissioner'; c.fillStyle = '#7a3410'; c.fillText('Joice Ramos', 310, 190); });
    this.u.tPainel.value = tx(1024, 984, (c) => { c.clearRect(0, 0, 1024, 984); desenharMarca(c, 322, 170, 380, '#ffffff', 4.4); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = '540 88px Kalnia'; c.fillText('Estética e Saúde', 512, 500, 860); });
  }
  porta(k: number): void { for (const f of this.grupo.children) { if (f.name === 'e') f.position.x = -k * 1.2; if (f.name === 'd') f.position.x = k * 1.2; } }
}

const VERT = /* glsl */ `
attribute float aTipo; attribute vec3 aCor; attribute vec2 aOrdem; attribute vec3 aCentro; uniform float uMontar;
varying vec3 vP,vN,vC,vCor; varying vec2 vU; varying float vT,vK; varying float vLuz;
void main(){
  float k=clamp(uMontar*1.9-aOrdem.x*.9,0.,1.); k=1.-pow(1.-k,3.); if(aOrdem.x<.001) k=1.;
  vec3 p=aCentro+(position-aCentro)*mix(.0,1.,k); p.y-=(1.-k)*1.6; p.z+=(1.-k)*2.4;
  vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=normal; vC=cameraPosition-w.xyz; vCor=aCor; vU=uv; vT=aTipo; vK=k; vLuz=aOrdem.y; gl_Position=projectionMatrix*viewMatrix*w;
}`;

const FRAG = /* glsl */ `
#define NL 7
uniform vec3 uLa[NL],uLb[NL]; uniform float uAcesa[NL],uForca[NL]; uniform sampler2D tPlaca,tPainel; uniform float uTempo,uDia; uniform vec3 uCeu;
varying vec3 vP,vN,vC,vCor; varying vec2 vU; varying float vT,vK,vLuz; ${RUIDO}
const float FUNDO=-6.5, ALT=3.1, LX=3.5;
float seg(vec3 p, vec3 a, vec3 b, out vec3 dir){ vec3 ab=b-a; float t=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.); vec3 d=a+ab*t-p; float l=length(d); dir=d/max(l,.001); return l; }
vec3 leds(vec3 p, vec3 n){ vec3 s=vec3(0.); for(int i=0;i<NL;i++){ if(uAcesa[i]<.004) continue; vec3 d; float l=seg(p,uLa[i],uLb[i],d); float nl=clamp(dot(n,d)*.75+.25,0.,1.); s+=vec3(1.,.80,.56)*uAcesa[i]*uForca[i]*nl/(.32+2.1*l*l+.55*l); } return s; }
vec3 madeira(vec2 q){ float v=fbm(vec3(q.x*16.,q.y*.9,1.)); float f=fbm(vec3(q.x*60.,q.y*2.2,5.)); return mix(vec3(.60,.42,.25),vec3(.80,.62,.42),v)*(.86+.22*f); }
vec3 marmorePiso(vec2 q){ vec2 z=abs(fract(q/1.18+.25)-.5); float j=smoothstep(.4965,.4995,max(z.x,z.y)); vec3 p=vec3(q*.62,floor(q.x/1.18+.25)*3.1+floor(q.y/1.18+.25)*7.7); p+=1.7*vec3(fbm(p*1.2),fbm(p*1.2+9.),0.);
  float v=smoothstep(.075,.0,abs(fbm(p*1.35)-.5)), w=smoothstep(.04,.0,abs(fbm(p*3.+4.)-.5)); vec3 c=vec3(.92,.905,.885)*(.95+.07*fbm(p*2.)); c=mix(c,vec3(.60,.42,.24),v*.62); c=mix(c,vec3(.52,.50,.50),w*.30); return mix(c,vec3(.66,.63,.60),j); }
void main(){
  if(vK<.02) discard;
  vec3 n=normalize(vN), V=normalize(vC), p=vP; int t=int(vT+.5); bool dentro=p.z<-.302; vec3 a=vCor; float al=1.;
  if(t==7){ float on=(p.z>-.3)?1.:uAcesa[int(vLuz+.5)]; gl_FragColor=vec4(mix(vec3(.55,.52,.48),a*2.6,on),1.); return; }
  if(t==1){ a*=.90+.16*fbm(p*34.); }
  if(t==3){ float f=fract(p.x/.105); float g=smoothstep(.0,.10,f)*smoothstep(1.,.74,f); n=normalize(vec3((f-.42)*1.5*(1.-g*.6),0.,1.)); a=madeira(p.xy)*mix(.22,1.,g); }
  if(t==4) a=madeira(p.xy);
  if(t==6){ vec3 q=vec3(p.xy*13.,1.); float f=fbm(q+fbm(q*.7)*2.4), f2=fbm(q*2.7+5.); a=mix(vec3(.02,.075,.025),vec3(.20,.42,.11),smoothstep(.25,.78,f))*(.55+.95*f2); n=normalize(n+vec3(f-.5,f2-.3,0.)*1.5); }
  if(t==9&&n.z>.5) a=texture2D(tPlaca,vU).rgb;
  float logo=0.; if(t==10&&n.z>.5){ a=madeira(p.xy*vec2(.7,1.)+3.); logo=texture2D(tPainel,vU).a; a=mix(a,vec3(.16,.075,.04),logo); }
  if(t==11||t==5) a=marmorePiso(t==5?p.xz:vec2(p.x+p.z,p.y*1.3));
  if(t==8) a*=.90+.16*fbm(p*9.);
  vec3 c; 
  if(!dentro){
    vec3 S=normalize(vec3(-.42,.78,.62)); float d=clamp(dot(n,S),0.,1.); 
    float som=1.; if(n.z>.5&&p.z<.1){ som=mix(.50,1.,smoothstep(5.35,4.75,p.y+ (p.x*.0))); if(p.x>-2.2&&p.x<2.9&&p.y<3.05) som*=mix(.52,1.,smoothstep(2.0,1.35,p.y+.12*(p.x-2.35)*step(2.35,p.x))); }
    if(t==8&&p.z<1.4) som*=mix(.66,1.,smoothstep(.0,1.3,p.z));
    c=a*(vec3(.50,.54,.58)*(.68+.32*n.y)+vec3(1.10,1.0,.86)*d*som)*uDia;
    c+=a*vec3(.95,.42,.18)*.16*clamp(n.y,0.,1.)*smoothstep(3.6,.0,p.z);
    if(t==2){ float pn=floor((p.x+4.68)/1.096); vec3 R=normalize(reflect(-V,n)+vec3(h11(pn+3.)-.5,h11(pn+9.)-.5,0.)*.09); float nu=fbm(vec3(R.x*1.7+p.x*.30,R.y*2.6+p.y*.62,2.)); nu=mix(nu,fbm(vec3(p.xy*vec2(1.1,2.1)+R.xy,6.)),.35); vec3 r=mix(vec3(.10,.12,.14),mix(uCeu*.95,vec3(1.),smoothstep(.46,.68,nu)),smoothstep(-.22,.34,R.y+nu*.30-.16+.05*sin(p.x*3.+sin(p.x*7.)))); float fr=.16+.62*pow(1.-clamp(dot(n,V),0.,1.),3.); c=mix(vec3(.022,.024,.028),r,fr+.10);
      if(p.y<2.8){ float q=uAcesa[3]; c+=vec3(1.,.66,.36)*.10*q*smoothstep(2.6,.4,p.y);} }
  } else {
    float d=9.; if(abs(n.y)<.5){ d=min(d,min(p.y,ALT-p.y)); } if(abs(n.x)<.5) d=min(d,LX-abs(p.x)); if(abs(n.z)<.5) d=min(d,p.z-FUNDO); float ao=mix(.50,1.,smoothstep(.0,.75,d));
    if(t==5){ for(int i=0;i<4;i++){ float x=i==0?-1.72:i==1?-.62:i==2?1.05:2.15; vec2 q=abs(p.xz-vec2(x,-5.53))-vec2(.40,.34); ao*=mix(.42,1.,smoothstep(-.18,.26,max(q.x,q.y))); } ao*=mix(.6,1.,smoothstep(.02,.30,length(p.xz-vec2(.21,-5.45))-.05)); }
    float total=0.; for(int i=0;i<NL;i++) total+=uAcesa[i]/float(NL);
    c=a*(vec3(.30,.27,.255)*(.35+.65*total)*(.80+.20*n.y)+leds(p,n)*.60+vec3(.75,.85,.95)*.34*smoothstep(-3.6,-.3,p.z)*(.5+.5*n.z+.4*n.y))*ao;
    if(t==0) c*=vec3(1.20,1.13,1.04);
    if(t==10) c+=mix(vec3(0.),vec3(1.,.62,.32)*.34*uAcesa[6],logo)*(.5+.5*sin(p.x*2.6+p.y*1.7+uTempo*.6));
    if(t==5||t==11){ vec3 R=reflect(-V,n); float fr=.10+.60*pow(1.-clamp(dot(n,V),0.,1.),3.2); vec3 r=vec3(.30,.26,.23)*total;
      if(t==5&&R.z<0.){ float tt=(FUNDO+.05-p.z)/R.z; vec3 h=p+R*tt; float bl=.05+.10*tt*.35;
        if(h.y<ALT){ vec3 w=vec3(.56,.40,.25)*(.35+.55*total); if(h.x<-2.25) w=vec3(.10,.22,.07)*(.4+.6*total); r=w; for(int i=0;i<3;i++) r+=vec3(1.,.82,.58)*uAcesa[i]*1.7*exp(-q2((h.x-uLa[i].x)/bl)); }
        else { vec3 g=p+R*((ALT-p.y)/R.y); r=vec3(.62,.57,.52)*(.3+.7*total); r+=vec3(1.,.84,.62)*1.8*(uAcesa[3]*exp(-q2((g.z+5.2)/.14))*step(abs(g.x),2.5)+uAcesa[4]*exp(-q2((g.x+2.5)/.12))*step(-5.2,g.z)+uAcesa[5]*exp(-q2((g.x-2.5)/.12))*step(-5.2,g.z)); } }
      c=mix(c,r,fr*ao); }
  }
  if(t==8){ al=1.-smoothstep(8.5,15.,length((p.xz-vec2(.8,1.))*vec2(1.,.80))); c*=al; }
  gl_FragColor=vec4(c,al);
}`;
