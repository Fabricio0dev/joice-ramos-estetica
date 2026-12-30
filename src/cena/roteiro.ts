// O roteiro: tudo o que a cena mostra e funcao pura de T, a posicao na historia.
// 0 inicio | 1 raiz | 2 desabrochar | 3 bem-me-quer | 4 rosto | 5 corpo | 6 avaliacoes | 7 clinica | 8 agendar | 9 duvidas | 10 rodape
export const f = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lin = (a: number, b: number, x: number): number => Math.min(1, Math.max(0, (x - a) / (b - a)));
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Cada petala ocupa um passo de T entre 3 e 4. */
export const PASSOS = 6.75;

interface Chave { t: number; p: [number, number, number]; a: [number, number, number]; d: [number, number]; }
const LARGO: Chave[] = [
  { t: 0, p: [0, 0.40, 8.4], a: [0, 0.40, 0], d: [0, 0.03] },
  { t: 0.06, p: [0, 0.40, 8.4], a: [0, 0.40, 0], d: [0, 0.03] },
  { t: 1.0, p: [0.5, -4.6, 7.6], a: [0.1, -4.7, 0], d: [0.34, 0] },
  { t: 1.62, p: [0.9, -8.2, 6.4], a: [0.2, -8.7, 0], d: [0.34, 0] },
  { t: 2.14, p: [0, 3.1, 8.4], a: [0, 0.45, 0], d: [0.36, -0.05] },
  { t: 2.62, p: [-1.6, 4.8, 6.3], a: [0, 0.35, 0], d: [0.50, -0.05] },
  { t: 3.0, p: [-0.4, 5.0, 6.5], a: [0, 0.3, 0], d: [0.46, -0.10] },
  { t: 3.88, p: [0.3, 4.2, 7.0], a: [0, 0.3, 0], d: [0.46, -0.10] },
  { t: 4.10, p: [-1.7, 0.15, 8.9], a: [0, -0.42, 0], d: [0.44, 0] },
  { t: 4.86, p: [2.3, 0.25, 8.0], a: [0, -0.38, 0], d: [0.44, 0] },
  { t: 5.14, p: [1.9, 0.2, 10.2], a: [0, 0.18, 0], d: [-0.44, 0] },
  { t: 5.86, p: [-2.3, 0.7, 9.4], a: [0, 0.12, 0], d: [-0.44, 0] },
  { t: 6.24, p: [0, 0, 14.6], a: [0, 0, 0], d: [0, 0] },
  { t: 6.86, p: [0, 0, 13.6], a: [0, 0, 0], d: [0, 0] },
  { t: 7.20, p: [2.4, 1.7, 17.5], a: [0.7, 2.7, 0], d: [-0.02, -0.06] },
  { t: 7.46, p: [1.3, 1.7, 15.2], a: [0.5, 2.7, 0], d: [-0.02, -0.06] },
  { t: 7.72, p: [0, 1.55, 4.6], a: [0, 1.5, -4], d: [0, 0] },
  { t: 7.95, p: [0, 1.5, 0.3], a: [0, 1.38, -6.4], d: [0, 0] },
  { t: 8.25, p: [0.1, 1.45, -0.7], a: [0.1, 1.32, -6.4], d: [0.30, 0] },
  { t: 9.03, p: [0.7, 1.4, -0.9], a: [0.2, 1.32, -6.4], d: [0.30, 0] },
  { t: 9.0301, p: [0, 0.5, 9.8], a: [0, 0.5, 0], d: [0, 0.28] },
  { t: 11, p: [0, 0.34, 9.0], a: [0, 0.34, 0], d: [0, 0.28] },
];
// Celular em pe: camera mais longe e objeto no terco de cima, texto embaixo.
const ALTO: Chave[] = LARGO.map((c) => ({ ...c, p: [...c.p], a: [...c.a], d: [0, 0] })) as Chave[];
const ajustar = (i: number, z: number, dy: number, extra?: Partial<Chave>) => { const c = ALTO[i]; c.p[2] *= z; c.p[0] *= 0.7; c.d = [0, dy]; Object.assign(c, extra); };
[[0, 1.12, 0.06], [1, 1.12, 0.06], [2, 1.1, 0.16], [3, 1.1, 0.16], [4, 1.25, 0.30], [5, 1.3, 0.30], [6, 1.32, 0.34], [7, 1.3, 0.34], [8, 1.08, 0.42], [9, 1.12, 0.42], [10, 1.22, 0.43], [11, 1.26, 0.43], [12, 1.12, 0.44], [13, 1.12, 0.44], [14, 1.45, 0.10], [15, 1.35, 0.10], [16, 1.2, 0.04], [17, 1, 0.04], [18, 1, 0.36], [19, 1, 0.36], [20, 1.05, 0.30], [21, 1.05, 0.30]].forEach(([i, z, d]) => ajustar(i, z, d));

// No celular o rodape e comprido: no fim, a camera mergulha e o texto fica todo dentro d'agua.
ALTO.splice(21, 0, { ...ALTO[20], t: 10.56 }); ALTO[22].p[1] = -1.5; ALTO[22].a[1] = -1.5;

export interface Quadro { p: [number, number, number]; a: [number, number, number]; d: [number, number]; }
export function camera(T: number, alto: number): Quadro {
  const ler = (K: Chave[]): Quadro => {
    let i = 0; while (i < K.length - 2 && T >= K[i + 1].t) i++;
    const a = K[i], b = K[i + 1], k = f(a.t, b.t, T);
    const m = (x: number[], y: number[]) => x.map((v, j) => mix(v, y[j], k));
    return { p: m(a.p, b.p) as Quadro['p'], a: m(a.a, b.a) as Quadro['a'], d: m(a.d, b.d) as Quadro['d'] };
  };
  const L = ler(LARGO); if (alto <= 0) return L;
  const A = ler(ALTO), m = (x: number[], y: number[]) => x.map((v, j) => mix(v, y[j], alto));
  return { p: m(L.p, A.p) as Quadro['p'], a: m(L.a, A.a) as Quadro['a'], d: m(L.d, A.d) as Quadro['d'] };
}

/** Mundos de cor. A troca acontece como agua subindo; a tinta diz se o texto por cima e claro ou escuro. */
export interface Mundo { t: number; dur: number; A: string; B: string; tinta: 'clara' | 'escura'; }
const passo = (i: number) => 3 + (i + 0.02) / PASSOS;
export const MUNDOS: Mundo[] = [
  { t: -1, dur: 0, A: '#ff9a5e', B: '#e8561d', tinta: 'escura' },
  { t: 1.6, dur: 0, A: '#fffdfa', B: '#eadfd6', tinta: 'escura' },
  { t: passo(1), dur: 0.05, A: '#7a2a2a', B: '#340c14', tinta: 'clara' },
  { t: passo(2), dur: 0.05, A: '#eef6f0', B: '#bcd6cb', tinta: 'escura' },
  { t: passo(3), dur: 0.05, A: '#ff9a5e', B: '#ec5f24', tinta: 'escura' },
  { t: passo(4), dur: 0.05, A: '#ffe1d2', B: '#ffb797', tinta: 'escura' },
  { t: passo(5), dur: 0.05, A: '#3c6a4c', B: '#143024', tinta: 'clara' },
  { t: passo(6), dur: 0.05, A: '#fffdfa', B: '#eadfd6', tinta: 'escura' },
  { t: 3.93, dur: 0.09, A: '#ff9550', B: '#e4531c', tinta: 'escura' },
  { t: 4.92, dur: 0.09, A: '#fff0e6', B: '#ffc3a3', tinta: 'escura' },
  { t: 5.92, dur: 0.09, A: '#6d2226', B: '#26080f', tinta: 'clara' },
  { t: 6.92, dur: 0.10, A: '#fdeee2', B: '#b9d2dc', tinta: 'escura' },
  { t: 9.03, dur: 0, A: '#ff9a5e', B: '#e8561d', tinta: 'escura' },
];
export function mundo(T: number): { de: Mundo; para: Mundo; k: number } {
  let i = 0; while (i < MUNDOS.length - 1 && T >= MUNDOS[i + 1].t) i++;
  const para = MUNDOS[i], de = MUNDOS[Math.max(0, i - 1)];
  return { de, para, k: para.dur ? lin(para.t, para.t + para.dur, T) : 1 };
}
export function tinta(T: number): 'clara' | 'escura' {
  if (T > 0.42 && T < 1.985) return 'clara';
  const m = mundo(T); return m.k > 0.86 ? m.para.tinta : m.de.tinta;
}

/** Enxame: de onde para onde as 629 petalas estao voando. */
export function voo(T: number): { de: number; para: number; k: number; visivel: boolean } {
  const V: [number, number, number, number][] = [[3.84, 4.36, 0, 1], [4.86, 5.36, 1, 2], [5.86, 6.40, 2, 3], [6.88, 7.34, 3, 4]];
  let r = V[0]; for (const v of V) if (T >= v[0]) r = v;
  return { de: r[2], para: r[3], k: lin(r[0], r[1], T), visivel: T > 3.85 && T < 8.4 };
}

/** Quantas das 629 petalas ja pousaram. Usa a mesma ordem de voo do shader. */
export function pousadas(k: number): number {
  let n = 0;
  for (let i = 0; i < 629; i++) { let p = ((i + 0.5) * 0.1031) % 1; p *= p + 33.33; p *= p + p; if (k * 1.75 - (i / 629) * 0.62 - (p % 1) * 0.13 >= 0.985) n++; }
  return n;
}
