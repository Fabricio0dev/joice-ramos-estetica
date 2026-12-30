// Entrada do site: tudo o que funciona sem 3D fica aqui, leve. A cena e a rolagem entram depois.
import { carregarQuandoPuder, ceder, orcamentoDoAparelho } from './nivel-aparelho';
import { estado } from './horario';

const raiz = document.documentElement;
const $ = <E extends HTMLElement>(s: string, d: ParentNode = document) => d.querySelector<E>(s)!;
const $$ = <E extends HTMLElement>(s: string, d: ParentNode = document) => [...d.querySelectorAll<E>(s)];
const orc = orcamentoDoAparelho();
let salvo: string | null = null;
try { salvo = localStorage.getItem('motion'); } catch { /* armazenamento bloqueado */ }
const parado = salvo === 'reduzido';
if (parado) { raiz.dataset.nivel = 'leve'; raiz.dataset.movimento = 'reduzido'; }
const anima = !parado && orc.nivel !== 'leve';
if (anima) raiz.classList.add('animado');

// ------------------------------------------------ horario vivo
const st = estado();
const pintarEstado = (e = estado()) => {
  $('[data-estado]').textContent = e.curto; $('[data-estado-flor]').textContent = e.flor; raiz.dataset.clinica = e.situacao;
};
pintarEstado(st); setInterval(() => pintarEstado(), 60_000);

// ------------------------------------------------ cabecalho e menu
const topo = $('#topo'), menuBt = $<HTMLButtonElement>('.abrir-menu'), menu = $('#menu');
let ultimoY = 0;
addEventListener('scroll', () => {
  const y = scrollY; if (Math.abs(y - ultimoY) < 6) return;
  topo.classList.toggle('escondido', y > ultimoY && y > innerHeight * 0.5 && !raiz.classList.contains('menu-aberto')); ultimoY = y;
  raiz.classList.toggle('rolou', y > innerHeight * 0.7);
}, { passive: true });
topo.addEventListener('focusin', () => topo.classList.remove('escondido'));
const abrirMenu = (v: boolean) => {
  raiz.classList.toggle('menu-aberto', v); menuBt.setAttribute('aria-expanded', String(v)); $('.so-leitor', menuBt).textContent = v ? 'Fechar menu' : 'Abrir menu';
  document.dispatchEvent(new CustomEvent('trava', { detail: v }));
  for (const el of [$('#conteudo'), $('#rodape')]) el.inert = v;
};
menuBt.addEventListener('click', () => abrirMenu(!raiz.classList.contains('menu-aberto')));
menu.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) abrirMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && raiz.classList.contains('menu-aberto')) { abrirMenu(false); menuBt.focus(); } });
matchMedia('(min-width: 1100px)').addEventListener('change', () => abrirMenu(false));

// O botao fixo some quando o agendamento ou o rodape ja estao na tela.
const naTela = new Set<Element>(), ioFixo = new IntersectionObserver((es) => { for (const e of es) e.isIntersecting ? naTela.add(e.target) : naTela.delete(e.target); raiz.classList.toggle('sem-fixo', naTela.size > 0); });
ioFixo.observe($('#agendar')); ioFixo.observe($('#rodape'));

// ------------------------------------------------ cuidados: um aberto por vez, e a escultura mostra onde
export type Ato = 'rosto' | 'corpo';
const escolher = (lista: HTMLElement, i: number, doDedo: boolean) => {
  if (doDedo) lista.dataset.mao = '1'; else if (lista.dataset.mao) return;
  if (lista.dataset.ativo === String(i)) return; lista.dataset.ativo = String(i);
  $$('button', lista).forEach((b, k) => b.setAttribute('aria-expanded', String(k === i)));
  document.dispatchEvent(new CustomEvent('cuidado', { detail: { ato: lista.dataset.cuidados as Ato, i } }));
};
for (const lista of $$('[data-cuidados]')) {
  lista.dataset.ativo = '0';
  $$('button', lista).forEach((b, i) => { b.addEventListener('click', () => escolher(lista, i, true)); b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') escolher(lista, i, true); }); });
  lista.addEventListener('pointerleave', () => { delete lista.dataset.mao; });
}
document.addEventListener('cuidado-rolagem', (e) => { const { ato, i } = (e as CustomEvent).detail; escolher($(`[data-cuidados="${ato}"]`), i, false); });

// ------------------------------------------------ mensagem do WhatsApp montada na hora
const form = $<HTMLFormElement>('#montador'), balao = $('[data-mensagem]'), enviar = $<HTMLAnchorElement>('#enviar');
const montar = (pulsa = true) => {
  const d = new FormData(form), area = String(d.get('area') ?? ''), hora = String(d.get('hora') ?? '');
  const msg = `Olá! Vim pelo site e gostaria de agendar uma avaliação. ${area ? `Quero cuidar ${area}` : 'Ainda não sei qual cuidado é para mim'} e, para mim, fica melhor ${hora}.`;
  balao.textContent = msg; if (pulsa) { balao.classList.remove('pulsa'); void balao.offsetWidth; balao.classList.add('pulsa'); }
  enviar.href = `https://wa.me/5521964136264?text=${encodeURIComponent(msg)}`;
};
form.addEventListener('change', () => montar()); form.addEventListener('submit', (e) => { e.preventDefault(); enviar.click(); }); montar(false);

// ------------------------------------------------ duvidas: abrem com altura fluida, uma de cada vez
for (const d of $$<HTMLDetailsElement>('.lista-duvidas details')) {
  $('summary', d).addEventListener('click', (e) => {
    if (parado) return; e.preventDefault();
    const mudar = (el: HTMLDetailsElement, abre: boolean) => {
      const corpo = $('div', el); if (el.open === abre && !el.dataset.mov) return; el.dataset.mov = '1'; if (abre) el.open = true; el.classList.toggle('aberta', abre);
      const a = corpo.animate({ height: abre ? ['0px', `${corpo.scrollHeight}px`] : [`${corpo.offsetHeight}px`, '0px'], opacity: abre ? [0, 1] : [1, 0] }, { duration: abre ? 480 : 340, easing: 'cubic-bezier(.4,0,.2,1)' });
      a.onfinish = () => { if (!abre) el.open = false; delete el.dataset.mov; };
    };
    const abre = !d.classList.contains('aberta');
    if (abre) $$<HTMLDetailsElement>('.lista-duvidas details.aberta').forEach((o) => mudar(o, false));
    mudar(d, abre);
  });
}

// ------------------------------------------------ reduzir movimento
const mov = $<HTMLButtonElement>('button[data-movimento]');
mov.setAttribute('aria-pressed', String(parado)); if (parado) mov.textContent = 'Movimento reduzido. Voltar ao normal';
mov.addEventListener('click', () => {
  try { if (parado) localStorage.removeItem('motion'); else localStorage.setItem('motion', 'reduzido'); } catch { /* armazenamento bloqueado */ }
  location.reload();
});

// ------------------------------------------------ petalas na versao leve: puxar troca o texto
const ol = $('[data-petalas]'), itens = $$('li', ol), contas = $$('.contas i');
export function mostrarPetala(i: number): void {
  itens.forEach((el, k) => { el.classList.toggle('ativa', k === i); el.classList.toggle('passou', k < i); });
  contas.forEach((el, k) => el.classList.toggle('foi', k < i + 1)); ol.dataset.i = String(i);
  $('[data-puxar]').textContent = i >= itens.length - 1 ? 'Não tem mal-me-quer. Continuar' : i < 0 ? 'Puxar a primeira pétala' : 'Puxar outra pétala';
}
mostrarPetala(anima ? -1 : 0);
if (!anima) $('[data-puxar]').addEventListener('click', () => { const i = Number(ol.dataset.i); if (i >= itens.length - 1) $('#rosto').scrollIntoView({ behavior: parado ? 'auto' : 'smooth' }); else mostrarPetala(i + 1); });

// ------------------------------------------------ cena e coreografia
if (anima) {
  const historia = ceder().then(() => import('./historia'));
  carregarQuandoPuder($('#inicio'), async () => {
    const [{ ligar }, { iniciar }] = await Promise.all([historia, import('./cena/iniciar')]);
    const c = await iniciar($<HTMLCanvasElement>('#cena'), orc, import.meta.env.BASE_URL);
    c.aberturaInicial(st.abertura); ligar(c); raiz.classList.add('cena-pronta');
    if (import.meta.env.DEV) Object.assign(window, { c });
  });
  historia.then(({ coreografar }) => coreografar(mostrarPetala));
} else {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  $$('.ato').forEach((a) => io.observe(a));
}
