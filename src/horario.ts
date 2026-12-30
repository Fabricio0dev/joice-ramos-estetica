// Horario vivo da clinica, sempre no fuso de Sao Paulo, qualquer que seja o relogio de quem visita.
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const ABRE: Record<number, [number, number] | null> = { 0: null, 1: [8, 20], 2: [8, 20], 3: [8, 20], 4: [8, 20], 5: [8, 20], 6: [8, 13] };
const FIXOS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];

function pascoa(a: number): Date {
  const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30;
  const i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7;
  const l = i - j, m = 3 + Math.floor((l + 40) / 44), d = l + 28 - 31 * Math.floor(m / 4);
  return new Date(Date.UTC(a, m - 1, d));
}
export function feriado(d: Date): boolean {
  if (FIXOS.includes(d.toISOString().slice(5, 10))) return true;
  const sexta = pascoa(d.getUTCFullYear()); sexta.setUTCDate(sexta.getUTCDate() - 2);
  return sexta.toISOString().slice(0, 10) === d.toISOString().slice(0, 10);
}
/** Data de Sao Paulo guardada como se fosse UTC, para contas simples de dia e hora. */
let relogio: Intl.DateTimeFormat | undefined; // criar o formatador custa caro em aparelho lento: uma vez basta
export function agoraEmSaoPaulo(agora = new Date()): Date {
  const p = Object.fromEntries((relogio ??= new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })).formatToParts(agora).map((x) => [x.type, x.value]));
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute));
}
export interface Estado { situacao: 'aberta' | 'fechada' | 'feriado'; curto: string; flor: string; /** abertura da flor, 0 a 1 */ abertura: number; }
export function estado(sp = agoraEmSaoPaulo()): Estado {
  const dia = sp.getUTCDay(), h = sp.getUTCHours() + sp.getUTCMinutes() / 60, hoje = ABRE[dia];
  if (hoje && feriado(sp)) return { situacao: 'feriado', curto: 'Hoje é feriado. Confirme o horário pelo WhatsApp.', flor: 'Hoje é feriado. A flor espera você confirmar.', abertura: 0.42 };
  if (hoje && h >= hoje[0] && h < hoje[1]) {
    const meio = Math.sin(Math.PI * Math.min(1, Math.max(0, (h - hoje[0] + 1.5) / (hoje[1] - hoje[0] + 3))));
    return { situacao: 'aberta', curto: `Aberta agora, até as ${hoje[1]}h.`, flor: 'A flor está aberta. A clínica também.', abertura: 0.55 + 0.30 * meio };
  }
  let n = hoje && h < hoje[0] ? 0 : 1, prox = new Date(sp);
  for (; n < 9; n++) { prox = new Date(sp); prox.setUTCDate(sp.getUTCDate() + n); if (ABRE[prox.getUTCDay()] && !feriado(prox)) break; }
  const quando = n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `${prox.getUTCDay() === 6 ? 'no' : 'na'} ${SEMANA[prox.getUTCDay()]}`;
  return { situacao: 'fechada', curto: `Fechada agora. Abre ${quando}, às 8h.`, flor: `A flor fechou. Abre ${quando}, às 8h.`, abertura: 0.40 };
}
