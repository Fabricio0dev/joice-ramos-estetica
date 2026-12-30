// Painel de medidas para testar num aparelho de verdade: abra o site com ?diagnostico no endereco.
let caixa: HTMLElement | null = null;
export function mostrar(nivel: string, v: unknown): void {
  const m = v as { ms: number; escala: number; amostras: number; tela: string; T: number; tri: number; placa: string; alvo: string };
  if (!caixa) { caixa = document.createElement('pre'); caixa.style.cssText = 'position:fixed;left:8px;top:64px;z-index:99;margin:0;padding:8px 10px;background:#000c;color:#fff;font:12px/1.45 monospace;border-radius:8px;pointer-events:none;white-space:pre-wrap;max-width:88vw'; document.body.append(caixa); }
  const n = navigator as Navigator & { deviceMemory?: number };
  caixa.textContent = `nível ${nivel} | ${m.ms ? (1000 / m.ms).toFixed(0) + ' quadros/s' : 'medindo...'}\ncena ${m.tela} (${m.escala}x, ${m.amostras} amostras, ${m.alvo})\nplaca ${m.placa}\n${n.hardwareConcurrency} núcleos, ${n.deviceMemory ?? '?'} GB | T ${m.T} | ${m.tri} tri.`;
}
