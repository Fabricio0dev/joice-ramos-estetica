// Decide quanto o aparelho aguenta e reduz a cena sozinho se ela engasgar. Sem dependencias.
// Nao define aparencia: cada site escolhe o que mostrar em cada nivel.
//   alto  = cena completa, com pos-processamento e particulas
//   medio = cena 3D com menos pixels, sem pos-processamento pesado
//   leve  = sem WebGL: a mesma historia com imagens pre-renderizadas, CSS e SVG animados
// Teste manual: ?nivel=leve | medio | alto

export type Nivel = 'leve' | 'medio' | 'alto';

export interface Sinais {
  memoriaGB?: number;
  nucleos?: number;
  toque: boolean;
  larguraMenor: number;
  economiaDeDados: boolean;
  rede?: string;
  webgl: boolean;
  /** Tempo de um laço fixo. Medido: 0,3 a 1,3 ms num notebook simples; 2,4 ms com o processador 6x mais lento. */
  cpuMs?: number;
}

export interface Orcamento {
  nivel: Nivel;
  webgl: boolean;
  dprMax: number;
  antialias: boolean;
  sombras: boolean;
  posProcessamento: boolean;
  /** Multiplicador para particulas, instancias e segmentos de geometria. */
  densidade: number;
  texturaMax: number;
  video: boolean;
}

const ORCAMENTOS: Record<Nivel, Omit<Orcamento, 'nivel'>> = {
  leve: { webgl: false, dprMax: 1, antialias: false, sombras: false, posProcessamento: false, densidade: 0, texturaMax: 512, video: false },
  medio: { webgl: true, dprMax: 1.25, antialias: false, sombras: false, posProcessamento: false, densidade: 0.4, texturaMax: 1024, video: true },
  alto: { webgl: true, dprMax: 2, antialias: true, sombras: true, posProcessamento: true, densidade: 1, texturaMax: 2048, video: true },
};

/** Regra pura, facil de testar. Memoria e rede nao existem no Safari: ausencia nunca rebaixa sozinha. */
export function classificar(s: Sinais): Nivel {
  const leve = !s.webgl || s.economiaDeDados
    || s.rede === 'slow-2g' || s.rede === '2g' || s.rede === '3g'
    || (s.memoriaGB !== undefined && s.memoriaGB <= 2)
    || (s.nucleos !== undefined && s.nucleos <= 2)
    || (s.cpuMs !== undefined && s.cpuMs >= 2);
  if (leve) return 'leve';
  const celular = s.toque && s.larguraMenor < 768;
  if (celular) return 'medio';
  if (s.memoriaGB !== undefined && s.memoriaGB <= 4) return 'medio';
  if (s.nucleos !== undefined && s.nucleos <= 4) return 'medio';
  return 'alto';
}

/** Menor de 4 medidas curtas (metade do laço, resultado dobrado). Custo total medido: 4 a 9 ms, abaixo do que trava a pagina (50 ms). */
function medirCpu(): number {
  let menor = Infinity;
  for (let r = 0; r < 4; r++) {
    const t = performance.now();
    let x = r + 1;
    for (let i = 0; i < 1e4; i++) x = Math.sqrt(x * 1.0001 + i) % 97;
    const dt = performance.now() - t;
    if (x >= 0 && dt < menor) menor = dt;
  }
  return menor * 2;
}

export function lerSinais(): Sinais {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  return {
    memoriaGB: n.deviceMemory,
    nucleos: n.hardwareConcurrency,
    toque: matchMedia('(pointer: coarse)').matches,
    larguraMenor: Math.min(screen.width, screen.height),
    economiaDeDados: n.connection?.saveData === true,
    rede: n.connection?.effectiveType,
    // Abrir um contexto WebGL so para testar custa cerca de 100 ms em aparelho fraco.
    // Aqui basta saber se existe; a placa e conferida com gpuServe() quando a cena real for criada.
    webgl: typeof WebGL2RenderingContext !== 'undefined',
    cpuMs: medirCpu(),
  };
}

/** Confira logo depois de criar o renderer. Falso = desenho por software: lance um erro e fique no nivel leve. */
export function gpuServe(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return !/swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}

const CHAVE = 'nivel-aparelho';
const ehNivel = (v: string | null): v is Nivel => v === 'leve' || v === 'medio' || v === 'alto';
const guardar = (n: Nivel) => { try { sessionStorage.setItem(CHAVE, n); } catch { /* armazenamento bloqueado */ } };

/** Chame uma vez, no inicio. Marca <html data-nivel="..."> para o CSS. */
export function orcamentoDoAparelho(): Orcamento {
  const forcado = new URLSearchParams(location.search).get('nivel');
  let salvo: string | null = null;
  try { salvo = sessionStorage.getItem(CHAVE); } catch { /* armazenamento bloqueado */ }
  const nivel = ehNivel(forcado) ? forcado : ehNivel(salvo) ? salvo : classificar(lerSinais());
  document.documentElement.dataset.nivel = nivel;
  return { nivel, ...ORCAMENTOS[nivel] };
}

/**
 * Carrega a cena pesada depois do conteudo: espera a pagina, um momento ocioso e a area ficar perto da tela.
 * O texto e a imagem do hero ja devem estar no HTML; a cena entra por cima quando estiver pronta.
 * Se a cena falhar (sem WebGL, sem placa, erro de rede), o site fica no nivel leve.
 */
export function carregarQuandoPuder(alvo: Element, carregar: () => Promise<unknown>, margem = '300px'): void {
  const ocioso = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 300));
  const observar = () => {
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      ocioso(() => { carregar().catch((e) => {
        document.documentElement.dataset.nivel = 'leve';
        guardar('leve');
        console.warn('Cena nao carregada; a versao leve continua na tela.', e);
      }); });
    }, { rootMargin: margem });
    io.observe(alvo);
  };
  if (document.readyState === 'complete') observar();
  else addEventListener('load', observar, { once: true });
}

/**
 * Devolve o controle ao navegador entre etapas pesadas, para toques e rolagem nao travarem.
 * Monte a cena assim: importar, await ceder(), geometrias, await ceder(), materiais,
 * await renderer.compileAsync(cena, camera) e so entao o primeiro quadro.
 */
export function ceder(): Promise<void> {
  const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  return s?.yield ? s.yield() : new Promise((ok) => setTimeout(ok, 0));
}

/**
 * Vigia a fluidez enquanto a cena esta visivel. Se a mediana passar de 1/40 s por 90 quadros,
 * chama aoReduzir com o proximo passo: 0.75 e 0.5 (multiplicador de resolucao) e, por fim, 'leve'.
 */
export function vigiarFluidez(aoReduzir: (passo: number | 'leve') => void): { quadro(agora: number): void; pausar(): void } {
  const passos: (number | 'leve')[] = [0.75, 0.5, 'leve'];
  let i = 0;
  let antes = 0;
  let descartar = 30;
  let tempos: number[] = [];
  return {
    pausar() { antes = 0; tempos = []; },
    quadro(agora) {
      const dt = agora - antes;
      antes = agora;
      // Aba oculta, troca de app ou primeiro quadro nao contam.
      if (document.hidden || dt <= 0 || dt > 500) return;
      if (descartar > 0) { descartar--; return; }
      tempos.push(dt);
      if (tempos.length < 90) return;
      const mediana = tempos.sort((a, b) => a - b)[45];
      tempos = [];
      if (mediana <= 25 || i >= passos.length) return;
      const passo = passos[i++];
      descartar = 30;
      // So abaixo de 18 quadros por segundo a proxima visita ja comeca na versao leve.
      if (passo === 'leve' && mediana > 55) guardar('leve');
      aoReduzir(passo);
    },
  };
}
