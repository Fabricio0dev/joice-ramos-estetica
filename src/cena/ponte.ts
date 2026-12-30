// Abre a cena onde ela rodar melhor: num trabalhador (celulares com Android) ou na propria pagina.
import { ajustarATela, type Orcamento } from '../nivel-aparelho';
import type { Ambiente, Controle } from './iniciar';

const forcado = new URLSearchParams(location.search).get('processo'); // teste manual: ?processo=pagina | trabalhador
/** So onde foi testado: navegadores Chromium. O Safari e o Firefox desenham na pagina, como sempre fizeram. */
const cabeTrabalhador = (o: Orcamento): boolean => forcado !== 'pagina' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype
  && (forcado === 'trabalhador' || (o.economico && 'userAgentData' in navigator));

const NOMES = ['alvo', 'ponteiro', 'tocar', 'aberturaInicial', 'foco', 'pausar', 'fixar', 'calmo', 'tamanho', 'oculto', 'parar'] as const;

function noTrabalhador(canvas: HTMLCanvasElement, o: Orcamento, base: string, { aviso, ...amb }: Ambiente): Promise<Controle> {
  return new Promise((ok, falha) => {
    const t = new Worker(new URL('./trabalhador.ts', import.meta.url), { type: 'module' });
    const desistir = (m: string) => { clearTimeout(prazo); t.terminate(); falha(new Error(m)); };
    const prazo = setTimeout(() => desistir('trabalhador sem resposta'), 45_000);
    t.onerror = (e) => { e.preventDefault(); desistir(`trabalhador: ${e.message}`); };
    t.onmessage = ({ data }) => {
      const [nome, a, b] = data as [string, unknown, unknown];
      if (nome === 'oi') {
        if (!a) return desistir('trabalhador sem 3D');
        const fora = canvas.transferControlToOffscreen(); t.postMessage(['abrir', { canvas: fora, o, base, amb }], [fora]);
      } else if (nome === 'falhou') desistir(String(a));
      else if (nome === 'aviso') aviso(a as Parameters<Ambiente['aviso']>[0], b);
      else if (nome === 'pronta') {
        clearTimeout(prazo); t.onerror = () => aviso('caiu');
        const c = { aoQuadro: () => { /* so na pagina */ } } as unknown as Record<string, unknown>;
        for (const n of NOMES) c[n] = (...args: unknown[]) => t.postMessage([n, ...args]);
        c.parar = () => { t.postMessage(['parar']); setTimeout(() => t.terminate(), 300); };
        ok(c as unknown as Controle);
      }
    };
  });
}

export async function abrirCena(canvas: HTMLCanvasElement, orc: Orcamento, base: string, aviso: Ambiente['aviso']): Promise<Controle> {
  const o = ajustarATela(orc, devicePixelRatio || 1);
  const medida = () => [canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight] as const;
  const [larg, alt] = medida();
  const amb: Ambiente = { larg, alt, dpr: devicePixelRatio || 1, celular: matchMedia('(max-width: 767px)').matches, aviso, diagnostico: new URLSearchParams(location.search).has('diagnostico'), placaFraca: new URLSearchParams(location.search).get('placa') === 'fraca' };
  let c: Controle | null = null;
  if (cabeTrabalhador(o)) {
    try { c = await noTrabalhador(canvas, o, base, amb); }
    catch (e) {
      if ((e as Error).message === 'sem-placa') throw e;
      console.warn('Cena no trabalhador nao abriu; tentando na pagina.', e);
      // Um canvas entregue ao trabalhador nao volta: entra um novo no lugar.
      const novo = canvas.cloneNode() as HTMLCanvasElement; canvas.replaceWith(novo); canvas = novo;
    }
  }
  if (!c) { const { iniciar } = await import('./iniciar'); c = await iniciar(canvas, o, base, amb); }
  const cena = c, ro = new ResizeObserver(() => cena.tamanho(...medida())); ro.observe(canvas);
  const ver = () => cena.oculto(document.hidden); document.addEventListener('visibilitychange', ver); ver();
  const parar = cena.parar.bind(cena); cena.parar = () => { ro.disconnect(); document.removeEventListener('visibilitychange', ver); parar(); };
  return cena;
}
