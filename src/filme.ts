// O filme: a propria cena 3D gravada em quadros e guiada pela rolagem. Para aparelhos sem placa 3D,
// com a placa defeituosa ou que nao acompanham nem no menor degrau. A historia e a mesma, inteira.
import type { Controle } from './cena/iniciar';
import { posicao, QUADROS } from './filme-mapa';

type Imagem = ImageBitmap | HTMLImageElement;
const decodificar = async (b: Blob): Promise<Imagem> => {
  if (typeof createImageBitmap === 'function') return createImageBitmap(b);
  const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); return i;
};
const soltar = (i: Imagem) => { if ('close' in i) i.close(); else URL.revokeObjectURL(i.src); };

export async function abrirFilme(canvas: HTMLCanvasElement, base: string): Promise<Controle> {
  const x = canvas.getContext('2d', { alpha: false })!, n = QUADROS.length;
  let pasta = '', arquivos: (Blob | null | undefined)[] = [], prontas = new Map<number, Imagem>(), decodificando = new Set<number>(), baixando = 0;
  let alvo = 0, Ts = 0, primeiro = true, vivo = true, oculta = false, pausado = false, calma = false, sujo = true, geracao = 0;
  let toque = { x: 0, y: 0, t: -9 };

  // Primeiro uma passada larga (a historia inteira em poucos quadros), depois as lacunas, sempre a partir de onde a pessoa esta.
  const proximo = (): number => {
    const c = Math.round(posicao(alvo));
    for (const passo of [1e9, 12, 4, 1]) for (let d = 0; d < n; d++) for (const i of [c + d, c - d]) if (i >= 0 && i < n && arquivos[i] === undefined && (passo === 1e9 ? d < 3 : i % passo === 0)) return i;
    return -1;
  };
  const baixar = () => {
    while (vivo && baixando < 5) {
      const i = proximo(); if (i < 0) return;
      const g = geracao; arquivos[i] = null; baixando++;
      fetch(`${base}filme/${pasta}/${String(i).padStart(3, '0')}.webp`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
        .then((b) => { if (g === geracao) { arquivos[i] = b; sujo = true; } }, () => { if (g === geracao) setTimeout(() => { arquivos[i] = undefined; baixar(); }, 3000); })
        .finally(() => { baixando--; baixar(); });
    }
  };
  const preparar = (c: number) => {
    // So a vizinhanca fica descompactada na memoria: cada quadro aberto ocupa cerca de 2 MB.
    for (const [i, im] of prontas) if (Math.abs(i - c) > 9 && prontas.size > 6) { soltar(im); prontas.delete(i); }
    for (let d = 0; d < 7; d++) for (const i of [c + d, c - d]) {
      const b = arquivos[i]; if (!b || prontas.has(i) || decodificando.has(i) || decodificando.size > 3) continue;
      const g = geracao; decodificando.add(i);
      decodificar(b).then((im) => { if (g === geracao && vivo) { prontas.set(i, im); sujo = true; } else soltar(im); }).catch(() => { /* quadro com defeito: usa o vizinho */ }).finally(() => decodificando.delete(i));
    }
  };
  const perto = (c: number): number => { let m = -1; for (const i of prontas.keys()) if (m < 0 || Math.abs(i - c) < Math.abs(m - c)) m = i; return m; };
  const pintar = (im: Imagem, alfa: number, zoom: number) => {
    const w = 'naturalWidth' in im ? im.naturalWidth : im.width, h = 'naturalHeight' in im ? im.naturalHeight : im.height, e = Math.max(canvas.width / w, canvas.height / h) * zoom;
    x.globalAlpha = alfa; x.drawImage(im, (canvas.width - w * e) / 2, (canvas.height - h * e) / 2, w * e, h * e);
  };
  const tamanho = (l: number, a: number) => {
    const p = l / a < 0.9 ? 'm' : 'p', d = Math.min(devicePixelRatio || 1, (p === 'm' ? 620 : 1100) / l); canvas.width = Math.round(l * d); canvas.height = Math.round(a * d); sujo = true;
    if (p !== pasta) { pasta = p; geracao++; arquivos = new Array(n); for (const im of prontas.values()) soltar(im); prontas = new Map(); decodificando = new Set(); baixar(); }
  };

  let antes = 0, relogio = 0, parada = 0, avisar: (() => void) | null = null;
  const quadro = (agora: number) => {
    if (!vivo) return; requestAnimationFrame(quadro); if (oculta || pausado) { antes = 0; return; }
    const dt = antes ? Math.min(0.06, (agora - antes) / 1000) : 0.016; antes = agora; relogio += dt;
    if (primeiro || Math.abs(alvo - Ts) > 1.15) { Ts = alvo; primeiro = false; sujo = true; } else if (Math.abs(alvo - Ts) > 0.0006) { Ts += (alvo - Ts) * (1 - Math.exp(-dt * 9)); sujo = true; }
    // Em movimento, um quadro se dissolve no outro. Parada, a imagem assenta no quadro inteiro mais proximo e fica nitida.
    const q0 = posicao(Ts), andando = Math.abs(alvo - Ts) > 0.004; if (parada > 0 && parada < 1) sujo = true; parada = andando ? 0 : Math.min(1, parada + dt * 4 + 1e-4);
    const p = q0 + (Math.round(q0) - q0) * parada * parada * (3 - 2 * parada), a = Math.floor(p), k = Math.min(1, Math.max(0, (p - a - 0.2) / 0.6)); preparar(Math.round(p));
    const onda = relogio - toque.t < 1.4; if (!sujo && calma && !onda) return; sujo = false;
    const zoom = calma ? 1 : 1.012 + 0.012 * Math.sin(relogio * 0.7), A = prontas.get(a), B = prontas.get(a + 1);
    // Entre os mundos 9.02 e 9.04 ha um corte escondido atras das duvidas: ali nao se mistura.
    if (A && (B || k < 0.02)) { pintar(A, 1, zoom); if (B && k > 0.02 && !(QUADROS[a] < 9.03 && QUADROS[a + 1] > 9.03)) pintar(B, k, zoom); }
    else { const i = perto(p); if (i < 0) return; pintar(prontas.get(i)!, 1, zoom); }
    if (onda) { const q = (relogio - toque.t) / 1.4; x.globalAlpha = (1 - q) * 0.5; x.strokeStyle = '#fff3e8'; x.lineWidth = 2; for (const r of [q, q * 0.68, q * 0.4]) { x.beginPath(); x.ellipse(toque.x * canvas.width, (1 - toque.y) * canvas.height, r * canvas.width * 0.42, r * canvas.width * 0.42, 0, 0, 7); x.stroke(); } }
    avisar?.();
  };
  tamanho(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight);
  const ro = new ResizeObserver(() => tamanho(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight)); ro.observe(canvas);
  const ver = () => { oculta = document.hidden; }; document.addEventListener('visibilitychange', ver);
  requestAnimationFrame(quadro);
  await new Promise<void>((ok) => { avisar = () => { avisar = null; ok(); }; });
  const nada = () => { /* o filme nao tem este controle */ };
  return {
    alvo: (v) => { alvo = v; }, tocar: (a, b) => { toque = { x: a, y: b, t: relogio }; }, pausar: (v) => { pausado = v; }, calmo: () => { calma = true; }, oculto: (v) => { oculta = v; },
    ponteiro: nada, aberturaInicial: nada, foco: nada, aoQuadro: nada, fixar: nada, tamanho: nada,
    parar: () => { vivo = false; geracao++; ro.disconnect(); document.removeEventListener('visibilitychange', ver); for (const im of prontas.values()) soltar(im); prontas.clear(); },
  };
}
