// Lotus do letreiro, redesenhado em curvas para textura, cabecalho e favicon.
export const PETALAS_MARCA = [
  'M50 8C39 21 36 36 50 57C64 36 61 21 50 8Z',
  'M29 17C25 33 30 47 47 59C44 41 39 27 29 17Z', 'M71 17C75 33 70 47 53 59C56 41 61 27 71 17Z',
  'M9 33C13 48 25 57 45 61C36 48 24 38 9 33Z', 'M91 33C87 48 75 57 55 61C64 48 76 38 91 33Z',
];
export function desenharMarca(c: CanvasRenderingContext2D, x: number, y: number, larg: number, cor: string, traco = 0): void {
  c.save(); c.translate(x, y); c.scale(larg / 100, larg / 100);
  for (const d of PETALAS_MARCA) { const p = new Path2D(d); if (traco) { c.lineWidth = traco; c.lineJoin = 'round'; c.strokeStyle = cor; c.stroke(p); } else { c.fillStyle = cor; c.fill(p); } }
  c.restore();
}
