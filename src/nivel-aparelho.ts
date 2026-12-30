// Decide COMO a cena 3D e desenhada em cada aparelho. Nunca decide SE ela aparece: todos recebem
// o 3D, a rolagem e as animacoes. O que muda e a nitidez e o custo de cada quadro. Sem dependencias.
//   alto  = computador: resolucao cheia e contas completas
//   medio = celular comum: mesma cena, ruido em textura, resolucao que sobe e desce ao vivo
//   eco   = celular lento: mesma cena, malhas mais leves e resolucao inicial menor
//   filme = sem placa 3D: a propria cena, gravada em quadros e guiada pela rolagem
//   leve  = so quando a pessoa pede "Reduzir movimento"
// Teste manual: ?nivel=alto | medio | eco | filme    Painel de medidas: ?diagnostico

export type Nivel = 'leve' | 'filme' | 'eco' | 'medio' | 'alto';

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

/** Um degrau de qualidade: pixels por ponto da tela e amostras de suavizacao das bordas. */
export interface Degrau { escala: number; amostras: number; }

export interface Orcamento {
  nivel: Nivel;
  /** Do mais nitido ao mais leve. O maestro anda por eles enquanto a pessoa navega. */
  degraus: Degrau[];
  /** Degrau em que a cena comeca. */
  inicio: number;
  /** Contas economicas (ruido em textura): celulares e tablets. */
  economico: boolean;
  /** Menor intervalo entre quadros, em ms. Tela de 90 Hz com placa fraca: 45 quadros firmes valem mais que 90 falhando. */
  intervalo: number;
}

const D = (escala: number, amostras: number): Degrau => ({ escala, amostras });
const ORCAMENTOS: Record<Nivel, Omit<Orcamento, 'nivel'>> = {
  leve: { degraus: [], inicio: 0, economico: false, intervalo: 0 },
  filme: { degraus: [], inicio: 0, economico: false, intervalo: 0 },
  eco: { degraus: [D(1.25, 4), D(1, 4), D(0.85, 4), D(0.72, 4), D(0.62, 4), D(0.54, 2)], inicio: 1, economico: true, intervalo: 13 },
  medio: { degraus: [D(1.75, 4), D(1.5, 4), D(1.25, 4), D(1, 4), D(0.85, 4), D(0.72, 4), D(0.62, 4), D(0.54, 2)], inicio: 1, economico: true, intervalo: 0 },
  alto: { degraus: [D(1.75, 4), D(1.3, 4), D(0.95, 4), D(0.75, 4), D(0.6, 0)], inicio: 0, economico: false, intervalo: 0 },
};

/** Regra pura, facil de testar. Memoria e rede nao existem no Safari: ausencia nunca rebaixa sozinha. */
export function classificar(s: Sinais): Exclude<Nivel, 'leve'> {
  if (!s.webgl) return 'filme';
  const celular = s.toque && s.larguraMenor < 768;
  const fraco = s.economiaDeDados
    || s.rede === 'slow-2g' || s.rede === '2g' || s.rede === '3g'
    || (s.memoriaGB !== undefined && s.memoriaGB <= (celular ? 4 : 2))
    || (s.nucleos !== undefined && s.nucleos <= (celular ? 4 : 2))
    || (s.toque && s.cpuMs !== undefined && s.cpuMs >= 1.6);
  if (fraco) return 'eco';
  if (s.toque || (s.cpuMs !== undefined && s.cpuMs >= 2)) return 'medio';
  if ((s.memoriaGB !== undefined && s.memoriaGB <= 4) || (s.nucleos !== undefined && s.nucleos <= 4)) return 'medio';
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

/** Confira logo depois de criar o renderer. Falso = desenho por software: use o filme. */
export function gpuServe(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return !/swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}

const CHAVE = 'aparelho-3d';
const ehNivel = (v: unknown): v is Exclude<Nivel, 'leve'> => v === 'filme' || v === 'eco' || v === 'medio' || v === 'alto';
interface Guardado { nivel?: unknown; escala?: number; }
const lerGuardado = (): Guardado => { try { return JSON.parse(sessionStorage.getItem(CHAVE) ?? '{}') as Guardado; } catch { return {}; } };
/** Lembra, so nesta visita, o que funcionou neste aparelho. */
export function lembrar(g: Guardado): void { try { sessionStorage.setItem(CHAVE, JSON.stringify({ ...lerGuardado(), ...g })); } catch { /* armazenamento bloqueado */ } }

/** Chame uma vez, no inicio. Marca <html data-nivel="..."> para o CSS. */
export function orcamentoDoAparelho(): Orcamento {
  const forcado = new URLSearchParams(location.search).get('nivel'), g = lerGuardado();
  const nivel = ehNivel(forcado) ? forcado : ehNivel(g.nivel) ? g.nivel : classificar(lerSinais());
  document.documentElement.dataset.nivel = nivel;
  const o = ORCAMENTOS[nivel];
  return { nivel, ...o, inicio: !ehNivel(forcado) && g.nivel === nivel && g.escala ? Math.max(o.inicio, o.degraus.findIndex((d) => d.escala <= g.escala!)) : o.inicio };
}

/**
 * Carrega a cena depois do conteudo: espera a pagina, um momento ocioso e a area ficar perto da tela.
 * O texto e a imagem do hero ja devem estar no HTML; a cena entra por cima quando estiver pronta.
 */
export function carregarQuandoPuder(alvo: Element, carregar: () => Promise<unknown>, margem = '300px'): void {
  const ocioso = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 300));
  const observar = () => {
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      ocioso(() => { carregar().catch((e) => console.warn('Cena nao carregada.', e)); });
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

/** Tira os degraus que esta tela nao mostra: pedir 1,5 numa tela de densidade 1 daria a mesma imagem. */
export function ajustarATela(o: Orcamento, dpr: number): Orcamento {
  const vistos = new Set<string>(), degraus: Degrau[] = []; let inicio = 0;
  o.degraus.forEach((d, i) => { const e = { ...d, escala: Math.min(d.escala, dpr) }, k = `${e.escala}/${e.amostras}`; if (!vistos.has(k)) { vistos.add(k); degraus.push(e); } if (i === o.inicio) inicio = degraus.length - 1; });
  return { ...o, degraus, inicio };
}

export interface Maestro {
  /** Chame a cada quadro desenhado. */
  quadro(agora: number): void;
  /** Aba oculta, cena parada ou tela mudando: esquece o ultimo tempo. */
  pausar(): void;
}

/** Quanto o degrau `k` deve levar, sabendo que o degrau `i` levou `ms`. Um quinto do custo nao depende dos pixels. */
export const custoEm = (o: Orcamento, i: number, ms: number, k: number): number => {
  const px = (d: Degrau) => d.escala * d.escala * (1 + d.amostras * 0.06); return ms * (0.2 + 0.8 * (px(o.degraus[k]) / px(o.degraus[i])));
};
/** Degrau mais nitido que cabe em `alvo` ms. */
export function degrauPara(o: Orcamento, i: number, ms: number, alvo: number): number {
  for (let k = 0; k < o.degraus.length; k++) if (custoEm(o, i, ms, k) <= alvo) return k;
  return o.degraus.length - 1;
}

/**
 * Mantem a fluidez trocando a nitidez, e so ela. Compara a mediana de cada janela (ate 40 quadros ou 0,7 s) com a meta:
 * duas janelas lentas seguidas saltam para o degrau que cabe (uma so pode ser a placa preparando algo pela primeira vez).
 * Se menos pixels nao ajudarem, o limite e outro (processador, ou celular preso em 30 quadros para poupar bateria): devolve a nitidez.
 * Folgado sobe um degrau; o que falhou so e tentado de novo depois de 8 s sem lentidao.
 * Sem saida e abaixo de 16 quadros por segundo, chama `esgotou`: dali para baixo o filme e mais bonito e mais fluido.
 */
export function maestro(o: Orcamento, trocar: (i: number) => void, esgotou: () => void, medir?: (ms: number, i: number) => void): Maestro {
  const alvo = o.intervalo ? 23 : 17, ruim = Math.max(26, alvo + 6), ultimo = o.degraus.length - 1;
  let i = o.inicio, teto = 0, antes = 0, descartar = 200, folga = 0, arrasto = 0, avisos = 0, soma = 0, quietoAte = 0, ultimaQueda = 0, tempos: number[] = [];
  let queda: { i: number; ms: number } | null = null;
  const ir = (n: number) => { i = n; descartar = 200; folga = 0; trocar(i); };
  const avaliar = (agora: number, m: number) => {
    if (queda) {
      const { i: origem, ms: era } = queda; queda = null;
      if (m > era * 0.9) { quietoAte = agora + 20000; teto = origem; ir(origem); return; }
    }
    if (m > ruim) {
      folga = 0; if (++avisos < 2) return;
      if (i < ultimo && agora > quietoAte) { avisos = 0; arrasto = 0; teto = i + 1; ultimaQueda = agora; queda = { i, ms: m }; ir(Math.max(i + 1, degrauPara(o, i, m, alvo))); }
      else if (m > 62 && ++arrasto >= 3) { arrasto = -99; esgotou(); }
    } else {
      avisos = 0; arrasto = 0; if (agora - ultimaQueda > 8000) teto = 0;
      if (m <= alvo + 1.5 && i > teto) { if (++folga >= 5) ir(i - 1); } else folga = 0;
    }
  };
  return {
    pausar() { antes = 0; soma = 0; tempos = []; },
    quadro(agora) {
      const dt = agora - antes, primeiro = antes === 0; antes = agora;
      if (primeiro || dt <= 0 || dt > 2000) return;
      if (descartar > 0) { descartar -= dt; return; }
      tempos.push(dt); soma += dt;
      if (tempos.length < 40 && !(soma > 700 && tempos.length >= 5)) return;
      const m = tempos.sort((a, b) => a - b)[tempos.length >> 1]; tempos = []; soma = 0; medir?.(m, i); avaliar(agora, m);
    },
  };
}
