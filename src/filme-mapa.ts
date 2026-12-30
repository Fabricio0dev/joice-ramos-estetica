// Em que pontos da historia (T) cada quadro do filme foi gravado. Trechos com mais movimento tem mais quadros.
// O gravador (ferramentas/gravar-filme.mjs) e o leitor (filme.ts) usam a mesma lista: mudou aqui, grave de novo.
const TRECHOS: [de: number, ate: number, quadros: number][] = [
  [0, 0.1, 1], [0.1, 1, 14], [1, 1.6, 8], [1.6, 2.2, 11], [2.2, 3, 12], [3, 3.9, 46], [3.9, 4.4, 15], [4.4, 4.86, 5], [4.86, 5.4, 15], [5.4, 5.86, 5],
  [5.86, 6.42, 15], [6.42, 6.88, 4], [6.88, 7.36, 15], [7.36, 8, 16], [8, 8.4, 4], [8.4, 9.02, 2], [9.04, 10, 2], [10, 11, 12],
];
export const QUADROS: number[] = TRECHOS.flatMap(([a, b, n]) => Array.from({ length: n }, (_, i) => +(a + ((b - a) * i) / n).toFixed(4))).concat(11);
/** O relogio da cena anda com a historia: a agua e as petalas se mexem conforme a pessoa rola. */
export const relogioDo = (T: number): number => 3 + T * 7;
/** Posicao de T na lista de quadros, com fracao. */
export function posicao(T: number): number {
  let a = 0, b = QUADROS.length - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (QUADROS[m] <= T) a = m; else b = m; }
  return a + Math.min(1, Math.max(0, (T - QUADROS[a]) / (QUADROS[b] - QUADROS[a] || 1)));
}
