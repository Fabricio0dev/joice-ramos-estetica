import * as T from 'three';
import { ceder, custoEm, degrauPara, gpuServe, maestro, type Maestro, type Orcamento } from '../nivel-aparelho';
import { PasseAgua } from './agua';
import { Carpas } from './carpas';
import { economizar } from './economia';
import { baixar, malha, marmore } from './escultura';
import { RUIDO } from './glsl';
import { Enxame, folhagem, Lotus, luz } from './petalas';
import { Predio } from './predio';
import { camera as camDe, f, lin, mix, mundo, PASSOS, voo } from './roteiro';

export interface Controle {
  /** Alvo da historia (0 a 11), vindo da rolagem. */
  alvo(T: number): void;
  ponteiro(x: number, y: number): void;
  tocar(x: number, y: number): void;
  aberturaInicial(v: number): void;
  foco(ato: 'rosto' | 'corpo', p: [number, number, number] | null): void;
  pausar(v: boolean): void;
  aoQuadro(cb: (T: number) => void): void;
  fixar(T: number | null, tempo?: number): void;
  /** Movimento proprio devagar, para quem pediu menos animacao no aparelho. */
  calmo(): void;
  tamanho(larg: number, alt: number): void;
  oculto(v: boolean): void;
  parar(): void;
}

/** O que a cena precisa saber da pagina. Ela pode rodar num trabalhador, onde nao existe `document`. */
export interface Ambiente {
  larg: number; alt: number; dpr: number; celular: boolean;
  /** caiu: a placa parou de responder. fraco: nem no menor degrau ficou fluido. degrau: mudou a nitidez. medida: so com ?diagnostico. */
  aviso(tipo: 'caiu' | 'fraco' | 'degrau' | 'medida' | 'completa', v?: unknown): void;
  diagnostico?: boolean;
  /** So para teste (?placa=fraca): aceita desenho por software, que imita uma placa muito lenta. */
  placaFraca?: boolean;
}
/** Erro definitivo: tentar de novo nao adianta, este aparelho precisa do filme. */
export const SEM_PLACA = 'sem-placa';

type Tela2D = CanvasRenderingContext2D;
const novaTela = (): HTMLCanvasElement => (typeof document === 'undefined' ? new OffscreenCanvas(4, 4) as unknown as HTMLCanvasElement : document.createElement('canvas'));
const fontes = (): FontFaceSet => (typeof document === 'undefined' ? (globalThis as unknown as { fonts: FontFaceSet }).fonts : document.fonts);

/** Alguns celulares nao desenham em 16 bits, ou desenham sem suavizacao. Pergunta antes, em vez de mostrar tela preta. */
function escolherAlvo(gl: WebGL2RenderingContext): { tipo: T.TextureDataType; maxAmostras: number } {
  const meio = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const serve = (fmt: number) => { const a = gl.getInternalformatParameter(gl.RENDERBUFFER, fmt, gl.SAMPLES) as Int32Array | null; return a?.length ? Math.max(...a) : 0; };
  if (meio) {
    const t = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 4, 4, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteFramebuffer(fb); gl.deleteTexture(t);
    if (ok) return { tipo: T.HalfFloatType, maxAmostras: serve(gl.RGBA16F) };
  }
  return { tipo: T.UnsignedByteType, maxAmostras: serve(gl.RGBA8) };
}

const v3 = () => new T.Vector3();
const ocioso = () => new Promise<void>((ok) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => ok(), { timeout: 700 }) : setTimeout(ok, 30)));

export async function iniciar(canvas: HTMLCanvasElement, o: Orcamento, base: string, amb: Ambiente): Promise<Controle> {
  const r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  const gl = r.getContext() as WebGL2RenderingContext;
  if (!gpuServe(gl) && !amb.placaFraca) { r.dispose(); throw new Error(SEM_PLACA); }
  r.toneMapping = T.NoToneMapping; r.setClearColor(0x000000, 0); r.autoClear = true;
  const forte = o.nivel === 'alto', eco = o.nivel === 'eco', { celular } = amb;
  const { tipo, maxAmostras } = escolherAlvo(gl); r.resetState();
  let degrau = o.inicio;
  const amostras = () => Math.min(o.degraus[degrau].amostras, maxAmostras);
  const passe = new PasseAgua(amostras(), tipo);
  const poupar = (g: T.Object3D) => { if (o.economico) economizar(g); }; poupar(passe.malha);
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 80);
  await ceder();

  // ---------------------------------------------------------------- lotus e agua
  const lotus = new Lotus(eco ? [8, 16] : celular ? [12, 22] : [16, 30]);
  cena.add(lotus.grupo);
  const curva = new T.CatmullRomCurve3([[0, 0.12, 0], [0.05, -1.2, 0.02], [-0.18, -3.4, -0.1], [0.22, -5.8, 0.1], [0.05, -8.2, 0], [0.12, -10.1, -0.1]].map(([x, y, z]) => new T.Vector3(x, y, z)));
  const matVerde = new T.ShaderMaterial({
    uniforms: { ...luz, uC: { value: new T.Color('#5a7a2c') } },
    vertexShader: 'varying vec3 vN,vP; void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform vec3 uLuz,uAmbiente,uC; varying vec3 vN,vP; ${RUIDO} void main(){vec3 n=normalize(vN);vec3 V=normalize(cameraPosition-vP);float d=pow(dot(n,normalize(uLuz))*.5+.5,1.5);float fr=pow(1.-clamp(dot(n,V),0.,1.),2.5);vec3 c=uC*(.75+.5*fbm(vP*vec3(9.,2.,9.)))*mix(1.,.42,smoothstep(-1.,-9.,vP.y));gl_FragColor=vec4(c*(uAmbiente*.55+d)+vec3(1.,.55,.28)*fr*.42,1.);}`,
  });
  const fundo = new T.Group(); cena.add(fundo);
  fundo.add(new T.Mesh(new T.TubeGeometry(curva, 90, 0.062, 10), matVerde));
  const matRaiz = matVerde.clone(); matRaiz.uniforms = { ...luz, uC: { value: new T.Color('#8a4f31') } };
  // Rizoma: a raiz do lotus, em gomos
  for (let i = 0; i < 7; i++) {
    const g = new T.Mesh(new T.CapsuleGeometry(0.34 - Math.abs(i - 3) * 0.02, 0.72, 8, 20), matRaiz);
    g.position.set((i - 3) * 1.18 + 0.1, -10.35 + Math.sin(i * 1.7) * 0.10, -0.3 + Math.cos(i * 2.1) * 0.18); g.rotation.z = Math.PI / 2 + Math.sin(i * 2.3) * 0.12; fundo.add(g);
    for (let k = 0; k < 5; k++) {
      const x = g.position.x - 0.5 + k * 0.05, a = i * 5 + k, c = new T.CatmullRomCurve3([new T.Vector3(x, -10.55, -0.2), new T.Vector3(x + Math.sin(a) * 0.3, -11.0, Math.cos(a) * 0.3), new T.Vector3(x + Math.sin(a * 2.1) * 0.7, -11.7 - (a % 3) * 0.2, Math.cos(a * 1.3) * 0.5)]);
      fundo.add(new T.Mesh(new T.TubeGeometry(c, 14, 0.018, 5), matRaiz));
    }
  }
  await ceder();
  // Folhas boiando: discos com nervuras, vistos de perfil na linha-d'agua
  const matFolha = new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { ...luz },
    vertexShader: 'varying vec3 vL,vN; void main(){vL=position;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 uLuz,uAmbiente; varying vec3 vL,vN; void main(){float a=atan(vL.z,vL.x),r=length(vL.xz);float n=smoothstep(.12,.0,abs(sin(a*9.)))*smoothstep(.05,.3,r);vec3 c=mix(vec3(.10,.27,.10),vec3(.27,.46,.15),smoothstep(.1,1.,r));c=mix(c,vec3(.55,.66,.30),n*.45);vec3 q=normalize(vN);if(!gl_FrontFacing)c=mix(c,vec3(.55,.32,.16),.55);float d=pow(abs(dot(q,normalize(uLuz)))*.6+.4,1.4);gl_FragColor=vec4(c*(uAmbiente*.5+d),1.);}',
  });
  const folhas = new T.Group(); cena.add(folhas);
  for (const [x, z, s, y] of [[-3.3, -1.6, 1.35, 0.03], [3.5, -2.2, 1.6, 0.05], [-1.9, 1.0, 0.72, 0.02], [2.35, 0.7, 0.86, 0.02], [-5.6, -3.6, 1.8, 0.05], [5.9, -3.4, 1.5, 0.04]]) {
    const g = new T.CircleGeometry(1, 56, 0.09, Math.PI * 2 - 0.18).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const rr = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, 0.10 * rr * rr + 0.03 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 7) * rr); }
    g.computeVertexNormals(); const m = new T.Mesh(g, matFolha); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = x * 2; m.userData.o = [x, z]; folhas.add(m);
    const c = new T.CatmullRomCurve3([new T.Vector3(x, 0, z), new T.Vector3(x * 0.92, -2.5, z), new T.Vector3(x * 0.6, -6, z * 0.6), new T.Vector3(x * 0.4, -10.3, 0)]); fundo.add(new T.Mesh(new T.TubeGeometry(c, 40, 0.032, 6), matVerde));
  }
  // Bolhas e poeira de luz
  const nb = forte ? 170 : eco ? 70 : 110, pb = new Float32Array(nb * 4);
  for (let i = 0; i < nb; i++) pb.set([(Math.random() - 0.5) * 11, Math.random() * 12, (Math.random() - 0.6) * 7, i % 4 ? 0.012 + Math.random() * 0.02 : 0.05 + Math.random() * 0.07], i * 4);
  const gb = new T.InstancedBufferGeometry(); gb.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); gb.setAttribute('aB', new T.InstancedBufferAttribute(pb, 4)); gb.instanceCount = nb;
  const uB = { uTempo: { value: 0 }, uGrandes: { value: 1 } };
  const bolhas = new T.Mesh(gb, new T.ShaderMaterial({
    uniforms: uB, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 aB; uniform float uTempo,uGrandes; varying vec2 vU; varying float vS; void main(){vU=position.xy;vS=aB.w;float y=mod(aB.y+uTempo*(.12+aB.w*4.),12.)-12.; vec4 c=viewMatrix*vec4(aB.x+.12*sin(uTempo*1.2+aB.y*9.),y,aB.z,1.);c.xy+=position.xy*aB.w*smoothstep(0.,-.5,y)*(aB.w>.04?uGrandes:1.);gl_Position=projectionMatrix*c;}',
    fragmentShader: 'varying vec2 vU; varying float vS; void main(){float r=length(vU);if(r>1.)discard;float g=vS>.04?1.:0.;float a=mix(smoothstep(1.,0.,r)*.55,smoothstep(.62,.97,r)*smoothstep(1.,.96,r)*.60+smoothstep(.30,.0,length(vU-vec2(-.35,.42)))*.85+.05,g);gl_FragColor=vec4(vec3(1.,.80,.62)*a,a*.6);}',
  }));
  bolhas.frustumCulled = false; cena.add(bolhas);
  // Espelho-d'agua claro, para quando a camera sobe e olha a flor de cima
  const uE = { uTempo: { value: 0 }, uCor: { value: new T.Color() }, uFlor: { value: new T.Color('#f36a2a') }, uAlfa: { value: 0 }, uQueda: { value: new T.Vector4(0, 0, -99, 0) } };
  const espelho = new T.Mesh(new T.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: uE, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vP; void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform float uTempo,uAlfa; uniform vec3 uCor,uFlor; uniform vec4 uQueda; varying vec3 vP; ${RUIDO}
      void main(){ vec2 p=vP.xz; float r=length(p); float o=sin(r*8.5-uTempo*1.5)*exp(-r*.42)*.5; float dq=length(p-uQueda.xy), dt=uTempo-uQueda.z; if(dt>0.) o+=1.5*sin((dq-dt*1.25)*13.)*exp(-q2((dq-dt*1.25)*1.8))*exp(-dt*.85)*uQueda.w;
        float nz=fbm(vec3(p*1.5+o*.12,uTempo*.14)); vec3 V=normalize(cameraPosition-vP);
        float refl=smoothstep(2.6,.35,r*(1.+.25*(nz-.5)+.12*o)); vec3 c=mix(uCor,uFlor,refl*.62); c+=vec3(1.)*(.11*o*exp(-r*.10)+.12*smoothstep(.56,.72,nz+o*.10)); c*=1.-.22*smoothstep(1.15,.25,r);
        float a=uAlfa*smoothstep(9.5,2.2,r); gl_FragColor=vec4(c*a,a*.96); }`,
  }));
  espelho.position.y = -0.03; espelho.renderOrder = -1; cena.add(espelho);

  const carpas = new Carpas(); cena.add(carpas.grupo);

  // ---------------------------------------------------------------- titulo meio submerso
  const titulo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    uniforms: { t: { value: null }, a: { value: 0 } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D t; uniform float a; varying vec2 u; void main(){float m=texture2D(t,u).a*a; gl_FragColor=vec4(vec3(1.,.965,.93)*m,m);}',
  }));
  titulo.renderOrder = 5; cena.add(titulo);
  const cv = novaTela(), cx = cv.getContext('2d') as Tela2D; let texTit: T.CanvasTexture | null = null, pesoTit = -1, altoTit = -1;
  const desenharTitulo = (peso: number, alto: boolean) => {
    if (Math.abs(peso - pesoTit) < (celular && peso < 560 ? 75 : 6) && Number(alto) === altoTit) return; // cada troca de peso reenvia a textura
    const W = eco ? 768 : celular ? 1024 : 2048, H = alto ? Math.round(W * 0.62) : Math.round(W * 0.20);
    if (cv.width !== W || cv.height !== H || !texTit) { cv.width = W; cv.height = H; texTit?.dispose(); texTit = new T.CanvasTexture(cv); texTit.anisotropy = 4; texTit.generateMipmaps = false; texTit.minFilter = T.LinearFilter; (titulo.material as T.ShaderMaterial).uniforms.t.value = texTit; }
    cx.clearRect(0, 0, W, H); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    const linhas = alto ? ['Bem me', 'quero.'] : ['Bem me quero.']; const tam = alto ? W * 0.262 : W * 0.1275;
    cx.font = `${Math.round(peso)} ${tam}px Kalnia`; (cx as unknown as { letterSpacing: string }).letterSpacing = `${-tam * 0.02}px`;
    linhas.forEach((l, i) => cx.fillText(l, W / 2, alto ? H * 0.40 + i * tam * 0.98 : H * 0.66, W * 0.99));
    texTit.needsUpdate = true; pesoTit = peso; altoTit = Number(alto);
  };

  // ---------------------------------------------------------------- resto do cenario, carregado depois
  const rosto = marmore(1), corpo = marmore(1.0); rosto.uniforms = { ...rosto.uniforms, uFoco: { value: new T.Vector4() }, uCorte: { value: -9 } }; corpo.uniforms = { ...corpo.uniforms, uFoco: { value: new T.Vector4() }, uCorte: { value: -9 } };
  const gRosto = new T.Group(), gCorpo = new T.Group(); cena.add(gRosto, gCorpo);
  let enxame: Enxame | null = null, predio: Predio | null = null; const giro = new T.Group(); cena.add(giro);
  const resto = async () => {
    const [mr, mc, pt] = await Promise.all([malha(`${base}modelos/rosto.bin`), malha(`${base}modelos/corpo.bin`), baixar(`${base}modelos/petalas.bin`)]);
    await ceder(); gRosto.add(new T.Mesh(mr, rosto)); gCorpo.add(new T.Mesh(mc, corpo));
    enxame = new Enxame(new Int16Array(pt), eco ? [2, 6] : celular ? [4, 7] : [6, 9]); cena.add(enxame.malha); await ceder();
    predio = new Predio(); predio.texturas(4, novaTela); predio.grupo.visible = false; cena.add(predio.grupo); await ceder();
    // Compila tudo antes de aparecer, no mesmo alvo em que sera desenhado (o programa muda com o alvo), com as luzes do predio acesas.
    poupar(cena); predio.grupo.visible = gRosto.visible = gCorpo.visible = true;
    for (const g of [gRosto, enxame.malha, predio.grupo]) { r.setRenderTarget(passe.alvo); const pronto = r.compileAsync(g, cam, cena); r.setRenderTarget(null); await pronto; await ceder(); }
    // Ensaio: um quadro escondido de cada ato envia malhas e texturas para a placa. O proximo quadro normal cobre este.
    for (const x of [4.5, 5.5, 6.6, 7.38, 8.2]) { await ocioso(); const g = Ts; Ts = x; aplicar(relogio); r.setRenderTarget(passe.alvo); r.render(cena, cam); Ts = g; aplicar(relogio); r.setRenderTarget(null); }
    amb.aviso('completa');
  };

  // ---------------------------------------------------------------- estado e quadro
  let alvo = 0, Ts = 0, fixo: number | null = null, tempoFixo: number | null = null, pausado = false, vivo = true, aberta0 = 0.4, veu = 0, mudou = false, oculta = false, caida = false;
  const pt = { x: 0, y: 0, sx: 0, sy: 0 }, focos = { rosto: new T.Vector4(), corpo: new T.Vector4() }, alvoFoco = { rosto: new T.Vector4(), corpo: new T.Vector4() };
  let cbQuadro: ((T: number) => void) | null = null, larg = amb.larg, alt = amb.alt, alto = 0;
  const cores = { base: new T.Color('#ffe6bf'), ponta: new T.Color('#f4631c'), folha: new T.Color('#6a2a16') };
  const coresPet = ['#f2641f', '#ff9350', '#f2641f', '#fff3e8', '#c2331c', '#ffd2b4'].map((c) => new T.Color(c)), basePet = ['#ffe0b8', '#ffe9cf', '#ffe0b8', '#ffffff', '#ff9a6a', '#fff6ee'].map((c) => new T.Color(c));
  const mA = new T.Matrix4(), mB = new T.Matrix4(), qA = new T.Quaternion(), qB = new T.Quaternion(), pA = v3(), pB = v3(), sA = v3(), sB = v3(), tmp = v3(), olho = v3(), inv = new T.Matrix4(), eul = new T.Euler();
  let ultimaQueda = -1;

  const tamanho = () => {
    const d = o.degraus[degrau].escala;
    passe.amostras(amostras()); r.setPixelRatio(d); r.setSize(larg, alt, false); passe.tamanho(Math.max(4, Math.round(larg * d)), Math.max(4, Math.round(alt * d)));
    const a = larg / alt; alto = 1 - lin(0.72, 1.15, a); cam.aspect = a; cam.fov = mix(30, 44, alto); if (a > 0.7 && a < 1.35) cam.fov = mix(cam.fov, 38, 0.5);
    if (pesoTit > 0) { const p = pesoTit; pesoTit = -1; desenharTitulo(p, alto > 0.5); }
  };

  function aplicar(tempo = 0): void {
    const t = Ts, q = camDe(t, alto);
    pt.sx += (pt.x - pt.sx) * 0.06; pt.sy += (pt.y - pt.sy) * 0.06;
    const dentro = t > 7.8 && t < 9.03, am = dentro ? 0.12 : 0.34;
    cam.position.set(q.p[0] + pt.sx * am, q.p[1] + pt.sy * am * 0.5 * (t < 0.4 ? 0 : 1), q.p[2]); cam.up.set(0, 1, 0); cam.lookAt(q.a[0], q.a[1] + (t < 0.4 || t > 9.03 ? 0 : 0), q.a[2]);
    cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = -q.d[0]; cam.projectionMatrix.elements[9] = -q.d[1]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();

    // agua
    const u = passe.u; u.uTempo.value = tempo;
    cam.getWorldDirection(olho); tmp.copy(cam.position).addScaledVector(olho.setY(0).normalize(), 5.2); tmp.y = 0; tmp.project(cam);
    const hero = t < 2.3, rodape = t > 9.03; const linha = tmp.y * 0.5 + 0.5;
    u.uLinha.value = hero ? (t > 2.04 ? mix(linha, -0.4, lin(2.04, 2.2, t)) : linha) : rodape ? linha : -1; u.uProf.value = lin(-3.5, -8.4, q.p[1]); u.uFundo.value = hero ? f(0.45, 1.1, t) * (1 - f(1.8, 2.05, t)) : 0; u.uOnda.value = 1 + 1.6 * f(0.1, 0.5, t) * (1 - f(2, 2.2, t));
    const m = mundo(t); u.uA0.value.set(m.de.A); u.uB0.value.set(m.de.B); u.uA1.value.set(m.para.A); u.uB1.value.set(m.para.B); u.uSobe.value = m.k;
    if (m.k >= 1) { u.uA0.value.copy(u.uA1.value); u.uB0.value.copy(u.uB1.value); u.uSobe.value = 0; }
    u.uHalo.value.set(0.5 + q.d[0] * 0.5, 0.56 + q.d[1] * 0.5, mix(0.95, 0.62, alto)); u.uVeu.value = veu;

    // luz por ato
    const noite = f(5.9, 6.1, t) * (1 - f(6.85, 7.0, t)); luz.uContraluz.value = mix(0.95, 0.55, f(4, 4.2, t)) + noite * 0.55;
    luz.uLuz.value.set(mix(0.45, 0.62, f(3.9, 4.1, t)), mix(0.85, 0.62, f(3.9, 4.1, t)), 0.55).applyAxisAngle(tmp.set(0, 1, 0), t > 3.9 && t < 6 ? Math.atan2(cam.position.x, cam.position.z) : 0);
    luz.uAmbiente.value.setRGB(0.66, 0.56, 0.52).multiplyScalar(1 - 0.25 * noite);

    // lotus
    // quando a camera sobe, as folhas se afastam e deixam o texto em agua limpa
    const longe = rodape ? 0 : f(2.12, 2.6, t); for (const l of folhas.children) { const [x, z] = l.userData.o as [number, number]; l.position.x = x * (1 + 0.55 * longe) - (x < 0 ? 1.1 * longe : 0); l.position.z = z - longe * (z > 0 ? 6.2 : 4.4) + 0.05 * Math.sin(tempo * 0.5 + x); l.rotation.y = x * 2 + longe * 0.6 + 0.04 * Math.sin(tempo * 0.4 + z); }
    const noLotus = t < 4.2 || rodape; lotus.grupo.visible = noLotus; fundo.visible = t < 2.4 || rodape; folhas.visible = t < 3.95 || rodape; bolhas.visible = t < 2.0 || rodape;
    if (noLotus) {
      const ab = rodape ? mix(0.95, aberta0, f(10.1, 10.75, t)) : mix(mix(aberta0, 0.22, f(0.25, 0.9, t)), 1, f(2.06, 2.74, t));
      const passoP = (t - 3) * PASSOS, fim = rodape ? 0 : f(3.84, 4.06, t);
      const esc = rodape || t < 1 ? 1.0 : 1.0; lotus.grupo.scale.setScalar(esc * (1 - 0.98 * fim)); lotus.grupo.position.set(0, -0.02 + 0.10 * ab + 0.018 * Math.sin(tempo * 1.1) - fim * 0.6, 0);
      lotus.grupo.rotation.set(0.025 * Math.sin(tempo * 0.8) + pt.sy * 0.03, 0.35 + (t < 3 ? t * 0.55 : 1.65 + (t - 3) * 1.5) + pt.sx * 0.10 + tempo * 0.02 * (rodape || t < 1 ? 1 : 0), 0.02 * Math.sin(tempo * 0.7 + 1)); lotus.grupo.updateMatrixWorld(); inv.copy(lotus.grupo.matrixWorld).invert();
      const queda = Math.floor(passoP + 0.55);
      if (t >= 3 && t < 3.95 && queda !== ultimaQueda) { ultimaQueda = queda; if (queda > 0) uE.uQueda.value.set(0.6, 0.9, tempo, 1); }
      lotus.atualizar(ab, tempo, cores, t < 2.9 || rodape ? undefined : (i, mm, fo, bs, pn) => {
        const k = lotus.soltas.indexOf(i);
        if (k < 0) return;
        const x = passoP - k; if (x <= 0) return;
        // presa -> solta -> exibida diante da camera -> levada pelo vento
        const sai = f(0.0, 0.44, x), vai = f(0.80, 1.18, x);
        mm.decompose(pA, qA, sA); pA.applyMatrix4(lotus.grupo.matrixWorld); qA.premultiply(qB.setFromRotationMatrix(lotus.grupo.matrixWorld));
        const lado = k % 2 ? 1 : -1, av = alto > 0.5;
        const dist = av ? 6.4 : 5.2, hh = dist * Math.tan((cam.fov * Math.PI) / 360), hw = hh * cam.aspect, tamP = av ? hh * 0.80 : hh * 1.22, giroZ = -0.36 * lado;
        const nx = av ? 0 : 0.52, ny = av ? 0.10 : -0.60;
        pB.set((nx - q.d[0]) * hw - lado * tamP * 0.16, (ny - q.d[1]) * hh + 0.04 * Math.sin(tempo * 0.8), -dist);
        pB.applyMatrix4(cam.matrixWorld); qB.setFromEuler(eul.set(0.16 + 0.05 * Math.sin(tempo * 0.9), 0.34 * lado + 0.10 * Math.sin(tempo * 0.7), giroZ + 0.05 * Math.sin(tempo * 0.8))).premultiply(cam.quaternion);
        const arco = Math.sin(Math.PI * sai); pA.lerp(pB, sai); pA.y += arco * 0.75; pA.addScaledVector(tmp.set(1, 0, 0).applyQuaternion(cam.quaternion), arco * lado * 0.7);
        qA.slerp(qB, sai); sB.setScalar(mix(sA.x, tamP, sai));
        if (vai > 0) { pA.addScaledVector(tmp.set(-lado * 0.35, -0.9, 0).applyQuaternion(cam.quaternion), vai * 4.2); pA.addScaledVector(tmp.set(0, 0, 1).applyQuaternion(cam.quaternion), vai * 2.1); qA.multiply(qB.setFromEuler(eul.set(vai * 2.1, vai * 1.4 * lado, vai * 1.1))); }
        mm.compose(pA, qA, sB).premultiply(inv); if (x > 1.2) mm.makeScale(0, 0, 0);
        fo.set(mix(fo.x, 0.46 + 0.07 * Math.sin(tempo), sai), mix(fo.y, 0.40, sai), mix(fo.z, 0.14, sai), mix(fo.w, 0.37, sai)); bs.lerp(basePet[k], sai); pn.lerp(coresPet[k], sai);
      });
    }
    espelho.visible = t > 2.05 && t < 3.95; uE.uAlfa.value = f(2.1, 2.3, t) * (1 - f(3.86, 3.94, t)); uE.uTempo.value = tempo; uB.uTempo.value = tempo;
    if (espelho.visible) { uE.uCor.value.set(m.k > 0.5 ? m.para.B : m.de.B).lerp(tmp2.set(m.k > 0.5 ? m.para.A : m.de.A), 0.35); }

    const naFlor = t > 2.1; carpas.atualizar(tempo, naFlor ? 1 : 0, q.p[1] - 0.25, rodape ? 0 : naFlor ? f(2.3, 2.5, t) * (1 - f(3.8, 3.9, t)) : f(0.38, 0.6, t) * (1 - f(1.9, 1.97, t)), naFlor ? tmp2.copy(uE.uCor.value) : u.uF1.value);
    uB.uGrandes.value = rodape ? 0 : 1;

    // titulo
    const at = t < 1.0 || t > 9.6; titulo.visible = at && t < 9;
    if (titulo.visible) { const z = 1.9, dist = cam.position.z - z, hv = 2 * dist * Math.tan((cam.fov * Math.PI) / 360), wv = hv * cam.aspect, av = alto > 0.5; const w = Math.min(wv * (av ? 0.93 : 0.94), 9.2), h = w * (av ? 0.62 : 0.20); titulo.scale.set(w, h, 1); titulo.position.set(0, av ? h * 0.10 : -h * 0.075, z); (titulo.material as T.ShaderMaterial).uniforms.a.value = 1 - f(0.75, 1, t); }

    // esculturas
    if (enxame) {
      const v = voo(t); enxame.malha.visible = v.visivel; enxame.u.uDe.value = v.de; enxame.u.uPara.value = v.para; enxame.u.uMix.value = v.k; enxame.u.uTempo.value = tempo;
      gRosto.visible = t > 3.98 && t < 5.1; gCorpo.visible = t > 4.96 && t < 6.12;
      rosto.uniforms.uCorte.value = mix(-2.6, 1.8, f(4.0, 4.30, t) - f(4.88, 5.06, t)); corpo.uniforms.uCorte.value = mix(-2.6, 2.9, f(5.0, 5.30, t) - f(5.88, 6.08, t));
      gRosto.position.y = 0.02 * Math.sin(tempo * 0.6); gCorpo.position.y = -0.16 + 0.03 * Math.sin(tempo * 0.7); gCorpo.rotation.y = (t - 5.5) * 1.1 + 0.06 * Math.sin(tempo * 0.4); gRosto.rotation.set(0.05 + 0.012 * Math.sin(tempo * 0.5), 0.02 * Math.sin(tempo * 0.35), 0);
      giro.position.set(0, 0, 0); giro.rotation.set(0, 0, 0); giro.scale.setScalar(1);
      const g = v.para === 1 ? gRosto : v.para === 2 ? gCorpo : giro; if (v.para === 3) { giro.rotation.z = tempo * 0.018 + (t - 6) * 0.35; giro.rotation.x = pt.sy * 0.10; giro.rotation.y = pt.sx * 0.12; giro.scale.setScalar(alto > 0.5 ? 0.68 : mix(0.74, 0.83, lin(1.33, 1.78, cam.aspect))); }
      g.updateMatrixWorld(); enxame.u.uGrupo.value.copy(g.matrixWorld);
      const gl = v.para === 3 ? v.k : 0; enxame.u.uPonta.value.set('#f0611f').lerp(tmp2.set('#ff8a45'), gl); enxame.u.uTom.value.set('#c93a12').lerp(tmp2.set('#ffb27a'), gl);
      for (const k of ['rosto', 'corpo'] as const) { focos[k].lerp(alvoFoco[k], 0.10); (k === 'rosto' ? rosto : corpo).uniforms.uFoco.value.copy(focos[k]); (k === 'rosto' ? rosto : corpo).uniforms.uTempo.value = tempo; }
      enxame.u.uFoco.value.copy(t < 5 ? focos.rosto : focos.corpo);
      rosto.uniforms.uRebote.value.set('#ff8a4a');
    }
    if (predio) {
      predio.grupo.visible = t > 6.9 && t < 9.03; const p = predio.u; p.uMontar.value = f(6.94, 7.34, t); p.uTempo.value = tempo; p.uCeu.value.set('#cfdfe4');
      p.uAcesa.value = [7.78, 7.82, 7.86, 7.62, 7.68, 7.68, 7.92].map((a) => f(a, a + 0.09, t)); predio.porta(f(7.50, 7.72, t)); p.uDia.value = 1;
      const pl = predio.grupo.getObjectByName('palma') as T.InstancedMesh | undefined; if (pl) { const mu = (pl.material as T.ShaderMaterial).uniforms; mu.uTempo.value = tempo; mu.uCresce.value = f(7.2, 7.42, t); pl.visible = t > 7.2; }
    }
  }
  const tmp2 = new T.Color();

  // A troca de tamanho espera o proximo quadro: mexer agora apagaria o que acabou de ser desenhado.
  let mediaMs = 0;
  let vigia: Maestro; const reger = () => maestro({ ...o, inicio: degrau }, (i) => { degrau = i; mudou = true; amb.aviso('degrau', o.degraus[i].escala); }, () => amb.aviso('fraco'), (ms) => { mediaMs = ms; });
  const gpu = import.meta.env.DEV ? cronometro(r.getContext() as WebGL2RenderingContext) : null; if (gpu) Object.assign(globalThis, { gpu: gpu.m, r3: r, passe, titulo, giro, forcar: (k: number, so = 0) => { const p = new Uint8Array(4), t0 = performance.now(); for (let i = 0; i < k; i++) { r.setRenderTarget(passe.alvo); if (so !== 2) r.render(cena, cam); if (so !== 1) passe.desenhar(r); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return (performance.now() - t0) / k; } });
  let antes = 0, relogio = 0, entrada = 0, medida = 0, ritmo = 1, comeco = 0;
  const quadro = (agora: number) => {
    if (!vivo) return; requestAnimationFrame(quadro);
    if (pausado || oculta || caida) { antes = 0; vigia.pausar(); return; }
    if (antes && agora - antes < o.intervalo) return;
    if (mudou) { mudou = false; tamanho(); }
    const dt = antes ? Math.min(0.05, (agora - antes) / 1000) : 0.016; antes = agora; relogio += dt * ritmo;
    const x = fixo ?? alvo;
    if (fixo !== null) { Ts = x; veu = 0; }
    else if (Math.abs(x - Ts) > 1.15) { veu = Math.min(1, veu + dt * 7); if (veu >= 1) Ts = x - Math.sign(x - Ts) * 0.12; } // salto pelo menu: um mergulho rapido de cor
    else { Ts += (x - Ts) * (1 - Math.exp(-dt * 7.5)); veu = Math.max(0, veu - dt * 2.6); }
    if (Ts < 1.05) { entrada = Math.min(1, entrada + dt / 1.5); const e = 1 - Math.pow(1 - entrada, 3); desenharTitulo(fixo !== null ? 560 : mix(100, 560, e), alto > 0.5); }
    const c0 = performance.now(); aplicar(tempoFixo ?? relogio); const c1 = performance.now(); gpu?.a('cena'); r.setRenderTarget(passe.alvo); r.render(cena, cam); gpu?.f(); gpu?.a('agua'); passe.desenhar(r); gpu?.f(); if (gpu) { gpu.m.js = [c1 - c0, performance.now() - c1]; } cbQuadro?.(Ts);
    comeco ||= agora; if (agora - comeco > 1600) vigia.quadro(agora);
    if (amb.diagnostico && agora - medida > 500) { medida = agora; amb.aviso('medida', { ms: mediaMs, escala: +r.getPixelRatio().toFixed(2), amostras: amostras(), tela: `${canvas.width}x${canvas.height}`, T: +Ts.toFixed(2), tri: r.info.render.triangles, placa: placa(gl), alvo: tipo === T.HalfFloatType ? '16 bits' : '8 bits' }); }
  };

  await Promise.all([fontes().load('560 80px Kalnia', 'Bem me quero.'), fontes().load('100 80px Kalnia', 'Bem')]).catch(() => { /* sem a fonte, vale a do sistema */ });
  poupar(cena);
  tamanho(); desenharTitulo(100, alto > 0.5); await ceder(); aplicar(); r.setRenderTarget(passe.alvo); const pronto = r.compileAsync(cena, cam); await passe.preparar(r); await pronto; await ceder();
  // Celular com pouca memoria derruba a placa quando troca de aplicativo. O Three.js recria tudo na volta; se ela nao vier, o filme assume.
  let espera: ReturnType<typeof setTimeout> | undefined;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); caida = true; espera = setTimeout(() => { vivo = false; amb.aviso('caiu'); }, 4000); });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(espera); caida = false; pesoTit = Math.max(pesoTit, 1); mudou = true; });
  // Prova real: desenha um quadro e olha os pontos. Tela preta ou transparente num ceu laranja quer dizer placa com defeito.
  r.setRenderTarget(passe.alvo); r.render(cena, cam); passe.desenhar(r);
  const px = new Uint8Array(4); let vivos = 0;
  for (const [x, y] of [[0.5, 0.94], [0.1, 0.8], [0.9, 0.8], [0.5, 0.75]]) { gl.readPixels(Math.floor(canvas.width * x), Math.floor(canvas.height * y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[0] + px[1] + px[2] > 40) vivos++; }
  if (vivos < 2) { r.dispose(); throw new Error(SEM_PLACA); }
  // Ainda escondida, a cena mede a propria placa e ja comeca na nitidez que ela aguenta. O primeiro quadro (acima) nao conta: ele prepara os programas.
  if (o.economico) {
    const t0 = performance.now(); let k = 0; do { r.setRenderTarget(passe.alvo); r.render(cena, cam); passe.desenhar(r); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); k++; } while (k < 4 && performance.now() - t0 < 160);
    const ms = (performance.now() - t0) / k, cabe = degrauPara(o, degrau, ms, eco ? 17 : 12);
    if (custoEm(o, degrau, ms, o.degraus.length - 1) > 55) { r.dispose(); throw new Error(SEM_PLACA); }
    if (cabe > degrau) { degrau = cabe; tamanho(); amb.aviso('degrau', o.degraus[degrau].escala); }
  }
  vigia = reger();
  requestAnimationFrame(quadro);
  resto().catch((e) => console.warn('Parte da cena nao carregou.', e));

  return {
    alvo: (x) => { alvo = x; }, ponteiro: (x, y) => { pt.x = x; pt.y = y; }, tocar: (x, y) => passe.tocar(x, y), aberturaInicial: (v) => { aberta0 = v; },
    foco: (a, p) => { if (p) alvoFoco[a].set(p[0], p[1], p[2], 1); else alvoFoco[a].w = 0; }, pausar: (v) => { pausado = v; }, calmo: () => { ritmo = 0.45; }, aoQuadro: (cb) => { cbQuadro = cb; },
    fixar: (x, tm) => { fixo = x; tempoFixo = tm ?? null; }, tamanho: (l, a) => { if (l === larg && a === alt) return; larg = l; alt = a; mudou = true; }, oculto: (v) => { oculta = v; }, parar: () => { vivo = false; r.dispose(); },
  };
}
export { folhagem };

const placa = (gl: WebGL2RenderingContext) => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); };

/** So no desenvolvimento: tempo real de GPU de cada passe, em ms. */
function cronometro(gl: WebGL2RenderingContext) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), m: Record<string, number | number[]> = {}, fila: [string, WebGLQuery][] = [];
  return { m, a(n: string) { if (!ext) return; while (fila.length && gl.getQueryParameter(fila[0][1], gl.QUERY_RESULT_AVAILABLE)) { const [k, q] = fila.shift()!; m[k] = +(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6).toFixed(2); gl.deleteQuery(q); } const q = gl.createQuery()!; fila.push([n, q]); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); }, f() { if (ext) gl.endQuery(ext.TIME_ELAPSED_EXT); } };
}
