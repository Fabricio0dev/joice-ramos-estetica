// A cena inteira num processo separado da pagina. Em celular lento, a rolagem e os toques
// continuam livres mesmo quando um quadro 3D demora: quem espera e a cena, nunca a pessoa.
import type { Orcamento } from '../nivel-aparelho';
import { iniciar, type Ambiente, type Controle } from './iniciar';

interface Pedido { canvas: OffscreenCanvas; o: Orcamento; base: string; amb: Omit<Ambiente, 'aviso'>; }
const eu = self as unknown as { postMessage(m: unknown): void; onmessage: ((e: MessageEvent) => void) | null; fonts?: FontFaceSet };
let c: Controle | null = null;

async function abrir({ canvas, o, base, amb }: Pedido): Promise<void> {
  // O trabalhador nao ve as fontes da pagina: o titulo 3D e a placa da fachada precisam delas. Vem do cache.
  for (const [nome, arq, peso] of [['Kalnia', 'kalnia-112', '100 700'], ['Commissioner', 'commissioner-flor', '300 700']]) eu.fonts?.add(new FontFace(nome, `url(${base}fontes/${arq}.woff2)`, { weight: peso }));
  c = await iniciar(canvas as unknown as HTMLCanvasElement, o, base, { ...amb, aviso: (tipo, v) => eu.postMessage(['aviso', tipo, v]) });
  if (import.meta.env.DEV) Object.assign(globalThis, { c });
  eu.postMessage(['pronta']);
}
eu.onmessage = ({ data }) => {
  const [nome, ...args] = data as [string, ...unknown[]];
  if (nome === 'abrir') abrir(args[0] as Pedido).catch((e: Error) => eu.postMessage(['falhou', e.message]));
  else (c as unknown as Record<string, (...a: unknown[]) => void> | null)?.[nome]?.(...args);
};
eu.postMessage(['oi', typeof OffscreenCanvas !== 'undefined' && 'WebGL2RenderingContext' in self && 'requestAnimationFrame' in self && !!eu.fonts]);
