// O lotus grande (28 petalas + folhas do logotipo) e o enxame de 629 petalas.
import * as T from 'three';
import { LUZ_PETALA, PETALA, RUIDO } from './glsl';

export const TOTAL = 629;
export const luz = {
  uLuz: { value: new T.Vector3(0.45, 0.8, 0.55) },
  uAmbiente: { value: new T.Color(0.62, 0.55, 0.52) },
  uContraluz: { value: 0.9 },
};

function malhaPetala(nu: number, nv: number): T.BufferGeometry {
  const g = new T.BufferGeometry();
  const q: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) q.push((i / nu) * 2 - 1, 1 - Math.pow(1 - j / nv, 1.25), 0);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(q, 3));
  g.setIndex(idx);
  return g;
}

const FRAG = /* glsl */ `
varying vec2 vQ; varying vec3 vN; varying vec3 vP; varying vec3 vBase; varying vec3 vPonta; varying float vAo; varying float vVida;
${LUZ_PETALA}
void main(){
  if(vVida<.004) discard;
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  gl_FragColor=vec4(corPetala(vQ,n,normalize(cameraPosition-vP),vBase,vPonta,vAo),1.);
}`;

export interface PecaLotus { az: number; anel: number; tam: number; larg: number; folha: boolean; }
const ANEIS = [
  { n: 5, r: 0.17, y: -0.05, ini: 0.30, fim: 1.72, tam: 1.18, larg: 0.32, folha: true, atraso: 0 },
  { n: 8, r: 0.17, y: 0.0, ini: 0.16, fim: 1.52, tam: 1.74, larg: 0.37, folha: false, atraso: 0.02 },
  { n: 8, r: 0.15, y: 0.04, ini: 0.12, fim: 1.36, tam: 1.62, larg: 0.36, folha: false, atraso: 0.12 },
  { n: 7, r: 0.12, y: 0.08, ini: 0.08, fim: 1.12, tam: 1.34, larg: 0.35, folha: false, atraso: 0.24 },
  { n: 5, r: 0.09, y: 0.11, ini: 0.05, fim: 0.90, tam: 1.0, larg: 0.32, folha: false, atraso: 0.36 },
];

const suave = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

export class Lotus {
  readonly grupo = new T.Group();
  readonly malha: T.InstancedMesh;
  readonly pecas: PecaLotus[] = [];
  /** Indices (na malha) das seis petalas que sao puxadas no bem-me-quer. */
  readonly soltas: number[] = [];
  private forma: T.InstancedBufferAttribute;
  private corA: T.InstancedBufferAttribute;
  private corB: T.InstancedBufferAttribute;
  private m = new T.Matrix4(); private a = new T.Matrix4(); private e = new T.Euler();
  private miolo: T.Mesh; private estames: T.InstancedMesh;

  constructor(seg: [number, number]) {
    ANEIS.forEach((an, k) => {
      for (let i = 0; i < an.n; i++) {
        const s = Math.sin(i * 12.9 + k * 78.2) * 0.5;
        this.pecas.push({ az: (i / an.n) * Math.PI * 2 + k * 0.43 + s * 0.10, anel: k, tam: an.tam * (1 + s * 0.07), larg: an.larg, folha: an.folha });
      }
    });
    const n = this.pecas.length;
    const geo = malhaPetala(...seg);
    this.forma = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
    this.corA = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
    this.corB = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('aForma', this.forma); geo.setAttribute('aBase', this.corA); geo.setAttribute('aPonta', this.corB);
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide, uniforms: { ...luz },
      vertexShader: /* glsl */ `
        attribute vec4 aForma; attribute vec4 aBase; attribute vec3 aPonta;
        varying vec2 vQ; varying vec3 vN; varying vec3 vP; varying vec3 vBase; varying vec3 vPonta; varying float vAo; varying float vVida;
        ${PETALA}
        void main(){
          vQ=position.xy; vec4 f=aForma;
          mat4 M=modelMatrix*instanceMatrix; vec4 w=M*vec4(petala(vQ,f),1.);
          vN=mat3(M)*normalPetala(vQ,f); vP=w.xyz; vBase=aBase.rgb; vPonta=aPonta; vVida=1.;
          vAo=mix(aBase.a,1.,smoothstep(.0,.62,vQ.y)); gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader: FRAG,
    });
    this.malha = new T.InstancedMesh(geo, mat, n);
    this.malha.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.malha.frustumCulled = false;
    this.grupo.add(this.malha);
    // Duas do anel externo, duas do segundo, duas do terceiro: saem em lados alternados.
    const doAnel = (k: number, i: number) => this.pecas.findIndex((p) => p.anel === k) + i;
    this.soltas = [doAnel(1, 1), doAnel(1, 5), doAnel(2, 7), doAnel(2, 2), doAnel(3, 0), doAnel(3, 4)];

    // Miolo: o cone de sementes tipico do lotus, com furos, e os estames.
    const cone = new T.CylinderGeometry(0.235, 0.12, 0.30, 40, 6);
    this.miolo = new T.Mesh(cone, new T.ShaderMaterial({
      uniforms: { ...luz },
      vertexShader: `varying vec3 vN; varying vec3 vL; varying vec3 vP; void main(){vL=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: /* glsl */ `uniform vec3 uLuz; uniform vec3 uAmbiente; varying vec3 vN; varying vec3 vL; varying vec3 vP;
        void main(){ vec3 n=normalize(vN); vec3 c=mix(vec3(.72,.60,.10),vec3(.93,.80,.24),smoothstep(-.15,.15,vL.y));
          if(vL.y>.146){ float r=length(vL.xz), a=atan(vL.z,vL.x); float anel=floor(r/.066+.5); float m=max(1.,anel*6.); float da=(fract(a/6.2832*m+.5*mod(anel,2.))-.5)*6.2832/m*r;
            float d=length(vec2(da,r-anel*.066)); float furo=smoothstep(.019,.024,d); float sem=smoothstep(.014,.008,d); c=mix(vec3(.33,.24,.03),c,furo); c=mix(c,vec3(.62,.70,.28),sem*.9);}
          float l=pow(dot(n,normalize(uLuz))*.5+.5,1.4); gl_FragColor=vec4(c*(uAmbiente*.5+l),1.); }`,
    }));
    this.miolo.position.y = 0.26;
    this.grupo.add(this.miolo);
    const ne = 84;
    this.estames = new T.InstancedMesh(new T.CapsuleGeometry(0.011, 0.20, 2, 5).translate(0, 0.11, 0), new T.MeshBasicMaterial({ color: 0xffc04a }), ne);
    for (let i = 0; i < ne; i++) {
      const az = i * 2.39996, r = 0.15 + 0.05 * ((i * 7) % 5) / 5;
      this.a.makeRotationY(az); this.m.makeTranslation(0, 0.11, r); this.a.multiply(this.m);
      this.m.makeRotationX(0.55 + 0.35 * Math.sin(i * 5.1)); this.a.multiply(this.m); this.estames.setMatrixAt(i, this.a);
    }
    this.grupo.add(this.estames);
    this.grupo.traverse((o) => { o.frustumCulled = false; });
  }

  /** Matriz da petala i presa na flor. abertura 0..1; sopro = vento do ponteiro. */
  matriz(i: number, abertura: number, t: number, saida: T.Matrix4): number {
    const p = this.pecas[i], an = ANEIS[p.anel];
    const o = suave((abertura - an.atraso) / (1 - 0.36));
    const respira = Math.sin(t * 0.9 + p.az * 2 + p.anel) * 0.018;
    const inc = an.ini + (an.fim - an.ini) * o + respira + Math.sin(i * 3.7) * 0.05 * o;
    saida.makeRotationY(p.az);
    this.m.makeTranslation(0, an.y, an.r); saida.multiply(this.m);
    this.m.makeRotationFromEuler(this.e.set(inc, 0, Math.sin(i * 7.3) * 0.05)); saida.multiply(this.m);
    this.m.makeScale(p.tam, p.tam, p.tam); saida.multiply(this.m);
    return o;
  }

  atualizar(abertura: number, t: number, cores: { base: T.Color; ponta: T.Color; folha: T.Color }, ajuste?: (i: number, m: T.Matrix4, forma: T.Vector4, base: T.Color, ponta: T.Color) => void): void {
    const f = new T.Vector4(), b = new T.Color(), c = new T.Color();
    for (let i = 0; i < this.pecas.length; i++) {
      const p = this.pecas[i];
      const o = this.matriz(i, abertura, t, this.a);
      f.set(1.05 - 0.62 * o, 0.62 - 0.12 * o, 0.02 + 0.13 * o, p.larg * (0.86 + 0.20 * o));
      if (p.folha) { b.copy(cores.folha).multiplyScalar(1.5); c.copy(cores.folha); } else { b.copy(cores.base); c.copy(cores.ponta).offsetHSL(Math.sin(i * 5.1) * 0.008, 0, Math.sin(i * 9.7) * 0.025 + (p.anel - 2) * 0.018); }
      ajuste?.(i, this.a, f, b, c);
      this.malha.setMatrixAt(i, this.a);
      this.forma.setXYZW(i, f.x, f.y, f.z, f.w);
      this.corA.setXYZW(i, b.r, b.g, b.b, 0.42 + 0.10 * o);
      this.corB.setXYZ(i, c.r, c.g, c.b);
    }
    this.malha.instanceMatrix.needsUpdate = true;
    this.forma.needsUpdate = this.corA.needsUpdate = this.corB.needsUpdate = true;
    this.estames.scale.setScalar(0.75 + 0.35 * abertura);
  }
}

// ------------------------------------------------------------------ enxame
export const ESTADO = { flor: 0, rosto: 1, corpo: 2, disco: 3, chao: 4 } as const;

export class Enxame {
  readonly malha: T.InstancedMesh;
  readonly u = {
    ...luz, tAlvos: { value: null as T.DataTexture | null }, uDe: { value: 0 }, uPara: { value: 1 }, uMix: { value: 0 }, uTempo: { value: 0 }, uGiro: { value: 1 },
    uGrupo: { value: new T.Matrix4() }, uBase: { value: new T.Color('#ffd9b0') }, uPonta: { value: new T.Color('#f0611f') }, uTom: { value: new T.Color('#c93a12') }, uFoco: { value: new T.Vector4(0, 0, 0, 0) },
  };
  constructor(alvos: Int16Array, seg: [number, number]) {
    const E = 5, d = new Float32Array(TOTAL * E * 2 * 4);
    const por = (e: number, i: number, v: number[]) => { d.set(v.slice(0, 4), (e * 2 * TOTAL + i) * 4); d.set(v.slice(4, 8), ((e * 2 + 1) * TOTAL + i) * 4); };
    const q = new T.Quaternion(), m = new T.Matrix4(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3();
    const olhar = (y: T.Vector3, z: T.Vector3) => { Y.copy(y).normalize(); Z.copy(z).addScaledVector(Y, -z.dot(Y)).normalize(); X.crossVectors(Y, Z); q.setFromRotationMatrix(m.makeBasis(X, Y, Z)); return [q.x, q.y, q.z, q.w]; };
    const ac = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < TOTAL; i++) {
      por(0, i, [Math.sin(i * ga) * 0.18, 0.42 + ac(i, 1) * 0.2, Math.cos(i * ga) * 0.18, 0.001, ...olhar(new T.Vector3(Math.sin(i * ga), 1, Math.cos(i * ga)), new T.Vector3(Math.sin(i * ga), 0.1, Math.cos(i * ga)))]);
      for (let e = 0; e < 2; e++) { const b = (e * TOTAL + i) * 8; por(e + 1, i, Array.from(alvos.subarray(b, b + 8), (x) => x / 4096)); }
      // Filotaxia: a mesma espiral das sementes de girassol e do cone do lotus.
      const r = 0.118 * Math.sqrt(i + 96), a = i * ga, dir = new T.Vector3(Math.cos(a), Math.sin(a), 0);
      por(3, i, [dir.x * r, dir.y * r, 0.42 - r * 0.24 + ac(i, 4) * 0.03, 0.18 + 0.062 * r, ...olhar(dir.clone().add(new T.Vector3(0, 0, 0.55)), new T.Vector3(-dir.x * 0.5, -dir.y * 0.5, 1))]);
      const z = 0.4 + Math.pow(ac(i, 5), 1.25) * 8.5, x = (ac(i, 6) + ac(i, 7) - 1) * (1.0 + z * 0.62), g = ac(i, 8) * 6.283;
      por(4, i, [x, 0.03 + ac(i, 9) * 0.03, z, 0.17 + ac(i, 10) * 0.12, ...olhar(new T.Vector3(Math.cos(g), 0.10, Math.sin(g)), new T.Vector3(0.1, -1, 0.1))]);
    }
    const tex = new T.DataTexture(d, TOTAL, E * 2, T.RGBAFormat, T.FloatType); tex.needsUpdate = true;
    this.u.tAlvos.value = tex;
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide, uniforms: this.u, glslVersion: null,
      vertexShader: /* glsl */ `
        precision highp sampler2D;
        uniform sampler2D tAlvos; uniform int uDe, uPara; uniform float uMix,uTempo,uGiro; uniform mat4 uGrupo; uniform vec3 uBase,uPonta,uTom; uniform vec4 uFoco;
        varying vec2 vQ; varying vec3 vN; varying vec3 vP; varying vec3 vBase; varying vec3 vPonta; varying float vAo; varying float vVida;
        ${RUIDO}${PETALA}
        vec3 gira(vec4 q, vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
        void main(){
          int id=gl_InstanceID; float s=h11(float(id)+.5), s2=h11(float(id)*1.7+3.1), ordem=float(id)/629.;
          vec4 A=texelFetch(tAlvos,ivec2(id,uDe*2),0), B=texelFetch(tAlvos,ivec2(id,uPara*2),0);
          vec4 qa=texelFetch(tAlvos,ivec2(id,uDe*2+1),0), qb=texelFetch(tAlvos,ivec2(id,uPara*2+1),0);
          float k=clamp(uMix*1.75-ordem*.62-s*.13,0.,1.); k=k*k*(3.-2.*k); float ar=sin(3.14159*k);
          vec4 q=normalize(mix(qa,dot(qa,qb)<0.?-qb:qb,k)); vec3 c=mix(A.xyz,B.xyz,k); float e=mix(A.w,B.w,k);
          e=max(e,ar*.20);
          float g=uGiro*ar*(1.6+s*2.4); float cg=cos(g),sg=sin(g);
          c.xz=mat2(cg,-sg,sg,cg)*c.xz*(1.+ar*(.45+s*.9)); c.y+=ar*(s2-.32)*2.1;
          c+=ar*.35*vec3(sin(uTempo*.9+s*40.),sin(uTempo*1.1+s2*40.),cos(uTempo*.8+s*30.));
          vQ=position.xy; vec4 f=vec4(.55+s*.25,.42,.10,.40);
          vec3 l=petala(vQ,f)*e, n=normalPetala(vQ,f);
          float fl=(.05*sin(uTempo*1.3+s*30.)+ar*(3.+s*5.))*1.; float cf=cos(fl),sf=sin(fl);
          l.yz=mat2(cf,sf,-sf,cf)*l.yz; n.yz=mat2(cf,sf,-sf,cf)*n.yz;
          vec4 w=uGrupo*vec4(gira(q,l)+c,1.); vN=mat3(uGrupo)*gira(q,n); vP=w.xyz;
          float fo=uFoco.w*smoothstep(.75,.0,distance(c,uFoco.xyz));
          vBase=mix(uBase,vec3(1.,.93,.8),fo*.6); vPonta=mix(mix(uPonta,uTom,s*.55),vec3(1.,.62,.32),fo*.7); vVida=e;
          vAo=mix(.50,1.,smoothstep(.0,.75,vQ.y))*(.88+.12*s); gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader: FRAG,
    });
    this.malha = new T.InstancedMesh(malhaPetala(...seg), mat, TOTAL);
    this.malha.frustumCulled = false;
  }
}

/** Folhas soltas com a mesma geometria da petala (palmeira da entrada, folhas do lotus). */
export function folhagem(l: { p: [number, number, number]; az: number; inc: number; tam: number; forma: [number, number, number]; larg: number; cor: string }[]): T.InstancedMesh {
  const g = malhaPetala(4, 14), n = l.length, f = new Float32Array(n * 4), c = new Float32Array(n * 3);
  g.setAttribute('aForma', new T.InstancedBufferAttribute(f, 4)); g.setAttribute('aCorF', new T.InstancedBufferAttribute(c, 3));
  const m = new T.InstancedMesh(g, new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { ...luz, uTempo: { value: 0 }, uCresce: { value: 1 } },
    vertexShader: /* glsl */ `attribute vec4 aForma; attribute vec3 aCorF; uniform float uTempo,uCresce; varying vec2 vQ; varying vec3 vN,vP,vBase,vPonta; varying float vAo,vVida; ${PETALA}
      void main(){ vQ=position.xy; vec4 f=aForma; f.x+=.05*sin(uTempo*1.1+float(gl_InstanceID)*2.1); mat4 M=modelMatrix*instanceMatrix; vec4 w=M*vec4(petala(vQ,f)*uCresce,1.); vN=mat3(M)*normalPetala(vQ,f); vP=w.xyz; vBase=aCorF*.7; vPonta=aCorF; vAo=mix(.45,1.,vQ.y); vVida=uCresce; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: FRAG,
  }), n);
  const a = new T.Matrix4(), b = new T.Matrix4(), k = new T.Color();
  l.forEach((o, i) => {
    a.makeTranslation(...o.p).multiply(b.makeRotationY(o.az)).multiply(b.makeRotationX(o.inc)).multiply(b.makeScale(o.tam, o.tam, o.tam)); m.setMatrixAt(i, a);
    f.set([...o.forma, o.larg], i * 4); k.set(o.cor); c.set([k.r, k.g, k.b], i * 3);
  });
  m.frustumCulled = false; return m;
}
