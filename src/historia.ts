// Rolagem -> T (posicao na historia) -> textos e cena. A cena nunca decide nada sozinha.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import type { Controle } from './cena/iniciar';
import { ceder } from './nivel-aparelho';
import { PASSOS, pousadas, tinta, voo } from './cena/roteiro';

gsap.registerPlugin(ScrollTrigger, SplitText);
const raiz = document.documentElement;
const $ = <E extends HTMLElement>(s: string, d: ParentNode = document) => d.querySelector<E>(s)!;
const $$ = <E extends HTMLElement>(s: string, d: ParentNode = document) => [...d.querySelectorAll<E>(s)];
const suave = raiz.dataset.movimento !== 'completo' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const CURVA = 'power3.out';
let ancoras: [number, number][] = [], T = 0, cena: Controle | null = null, lenis: Lenis | null = null;

function medir(): void {
  const atos = $$('.ato'), y0 = scrollY, topo = (e: HTMLElement) => e.getBoundingClientRect().top + y0;
  ancoras = atos.slice(0, 10).map((a, i) => [topo(a), i]);
  const rod = atos[10], fim = raiz.scrollHeight - innerHeight; ancoras.push([Math.min(topo(rod) - innerHeight, fim - 2), 10], [fim, 11]);
}
const paraT = (y: number): number => {
  let i = 0; while (i < ancoras.length - 2 && y >= ancoras[i + 1][0]) i++;
  const [a, ta] = ancoras[i], [b, tb] = ancoras[i + 1]; return ta + (tb - ta) * Math.min(1, Math.max(0, (y - a) / Math.max(1, b - a)));
};
const paraY = (t: number): number => {
  let i = 0; while (i < ancoras.length - 2 && t >= ancoras[i + 1][1]) i++;
  const [a, ta] = ancoras[i], [b, tb] = ancoras[i + 1]; return a + ((b - a) * (t - ta)) / (tb - ta);
};
export function irPara(y: number, dur = 1.4): void { if (lenis) lenis.scrollTo(y, { duration: dur, easing: (x) => 1 - Math.pow(1 - x, 4) }); else scrollTo({ top: y, behavior: suave ? 'auto' : 'smooth' }); }

const FOCO: Record<'rosto' | 'corpo', [number, number, number][]> = {
  rosto: [[0.36, -0.12, 0.56], [0, 0.42, 0.78], [-0.36, -0.14, 0.56], [0.30, -0.44, 0.48], [0.36, 0.12, 0.58]],
  corpo: [[0, 1.12, 0.02], [0, 0.52, 0.16], [0.52, 1.75, 0], [0.10, 0.92, 0.12], [0, -0.35, 0.55]],
};

export function coreografar(mostrarPetala: (i: number) => void): void {
  if (!suave) {
    lenis = new Lenis({ lerp: 0.115, wheelMultiplier: 0.95, anchors: false });
    lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((t) => lenis!.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  }
  document.addEventListener('trava', (e) => { if (lenis) (e as CustomEvent).detail ? lenis.stop() : lenis.start(); });
  medir(); let espera = 0; const remedir = () => { clearTimeout(espera); espera = window.setTimeout(() => { medir(); ScrollTrigger.refresh(); aplicar(); }, 180); };
  addEventListener('resize', remedir); document.fonts?.ready.then(remedir); addEventListener('load', remedir); $('.lista-duvidas').addEventListener('click', () => setTimeout(remedir, 520));
  // Ancoras internas: cada ato tem um ponto bom de chegada, com a cena ja formada
  const CHEGA: Record<string, number> = { inicio: 0, raiz: 1.12, desabrochar: 2.4, 'bem-me-quer': 3.09, rosto: 4.4, corpo: 5.4, avaliacoes: 6.45, clinica: 7.36 };
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]'); if (!a) return; const id = a.hash.slice(1), alvo = document.getElementById(id); if (!alvo) return;
    e.preventDefault(); medir(); lenis?.start(); const y = id === 'conteudo' ? 0 : id in CHEGA ? paraY(CHEGA[id]) : alvo.getBoundingClientRect().top + scrollY - (id === 'agendar' ? 0 : 20);
    irPara(y, Math.min(2.2, 1.1 + Math.abs(y - scrollY) / innerHeight * 0.06)); history.replaceState(null, '', `#${id}`); if (id === 'conteudo') alvo.focus({ preventScroll: true });
  });

  // ------------------------------------------------ textos: entram em linhas, saem com a rolagem
  document.fonts.ready.then(async () => {
    for (const ato of $$('.ato:not(.ato-0):not(.ato-10)')) {
      await ceder();
      const fluxo = ato.matches('.ato-8, .ato-9'), h2 = $('[data-linhas]', ato), itens = $$('[data-entra]', ato);
      const gat = { trigger: ato, start: fluxo ? 'top 62%' : 'top 30%', toggleActions: 'play none none reverse' };
      if (h2) SplitText.create(h2, { type: 'lines', mask: 'lines', autoSplit: true, onSplit: (s) => gsap.fromTo(s.lines, { yPercent: 108, rotate: 2.5, transformOrigin: '0 100%' }, { yPercent: 0, rotate: 0, duration: 0.95, stagger: 0.09, ease: CURVA, scrollTrigger: gat }) });
      if (itens.length) gsap.fromTo(itens, { y: 34, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.06, delay: 0.16, ease: CURVA, scrollTrigger: gat });
      if (!fluxo && !ato.matches('.ato-7')) for (const tx of $$('.texto', ato)) gsap.fromTo(tx, { opacity: 1, y: 0 }, { opacity: 0, y: -90, ease: 'none', immediateRender: false, scrollTrigger: { trigger: ato, start: 'bottom 100%', end: 'bottom 52%', scrub: true } });
    }
    await ceder();
    const base = $('.heroi-base'); gsap.fromTo(base, { opacity: 1, y: 0 }, { opacity: 0, y: -60, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.ato-0', start: '4% top', end: '26% top', scrub: true } });
    gsap.fromTo('.titulo', { opacity: 1 }, { opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.ato-0', start: '8% top', end: '34% top', scrub: true } });
    gsap.fromTo('.rodape > *', { y: 46, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.09, ease: CURVA, scrollTrigger: { trigger: '.rodape', start: 'top 88%', toggleActions: 'play none none reverse' } });
    gsap.fromTo('[data-assuntos] li', { '--v': 0 }, { '--v': 1, duration: 1.1, stagger: 0.07, ease: CURVA, scrollTrigger: { trigger: '.ato-6', start: 'top -20%', toggleActions: 'play none none reverse' } });
  });

  // Titulo que floresce: cada letra engorda quando a flor abre
  const fl = $('[data-floresce]'), letras: HTMLElement[] = [];
  for (const s of $$('span', fl)) { const txt = s.textContent!; s.textContent = ''; s.setAttribute('aria-hidden', 'true'); for (const c of txt) { const l = document.createElement('i'); l.textContent = c === ' ' ? '\u00a0' : c; s.append(l); letras.push(l); } }

  // So o ato da vez recebe toques; os outros continuam no HTML para leitores de tela e teclado.
  const palcos = $$('.animado .ato').slice(0, 8).map((el, i) => ({ el, i, h: Number(el.style.getPropertyValue('--h')) || 1 }));
  // Teclado: ao focar algo de outro ato, a rolagem leva a pessoa ate onde aquilo aparece.
  document.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement, ato = el.closest<HTMLElement>('.ato'); if (!ato || !el.matches(':focus-visible')) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      medir(); const t = paraT(scrollY), i = Number(ato.dataset.ato), h = palcos[i]?.h ?? 1;
      if (i === 0) { if (t > 0.05) irPara(0, 0.8); }
      else if (i < 8) { const [de, ate] = i === 7 ? [7.17, 7.53] : [CHEGA[ato.id] - 0.08, i + 1 - 0.8 / h]; if (t < de || t > ate) irPara(paraY(CHEGA[ato.id]), 0.8); }
      else { const b = el.getBoundingClientRect(); if (b.top < 90 || b.bottom > innerHeight - 40) irPara(scrollY + b.top - innerHeight * 0.45, 0.7); }
    }));
  });

  const contagem = $('[data-contagem]'), ato7 = $('.ato-7'), marca = $$('.marca path'), puxar = $('[data-puxar]'); const cheio: string[] = []; let petAnt = -2, nAnt = -1, fase = '';
  puxar.addEventListener('click', () => { medir(); const i = Math.max(-1, Math.floor((T - 3) * PASSOS - 0.06)); irPara(paraY(i + 1 > 5 ? 4.4 : 3 + (i + 1 + 0.62) / PASSOS), 1.25); });
  $('#cena').addEventListener('click', () => { if (T > 3.02 && T < 3.86) puxar.click(); });

  function aplicar(): void {
    T = paraT(scrollY); cena?.alvo(T); if (import.meta.env.DEV) raiz.dataset.t = T.toFixed(3);
    const tn = tinta(T); if (raiz.dataset.tinta !== tn) raiz.dataset.tinta = tn;
    for (const { el, i, h } of palcos) el.classList.toggle('inerte', T < i - 0.3 / h || T > (i ? i + 1 - 0.7 / h : 0.2));
    marca.forEach((p, i) => { const c = Math.min(1, Math.max(0, T / 2.2 - i)).toFixed(2); if (cheio[i] !== c) { cheio[i] = c; p.style.setProperty('--c', c); } });
    if (T > 1.8 && T < 3.1) { const k = (T - 2.06) / 0.62; letras.forEach((l, i) => { const x = Math.min(1, Math.max(0, k * 1.7 - (i / letras.length) * 0.7)); const w = String(100 + Math.round(30 * x * x * (3 - 2 * x)) * 20); if (l.style.fontWeight !== w) l.style.fontWeight = w; }); }
    if (T > 2.8 && T < 4.2) { const i = T < 3.02 ? -1 : Math.min(5, Math.max(0, Math.floor((T - 3) * PASSOS - 0.06))); if (i !== petAnt) { petAnt = i; mostrarPetala(i); } }
    for (const [ato, t0] of [['rosto', 4.30], ['corpo', 5.30]] as const) if (T > t0 - 0.3 && T < t0 + 0.6) document.dispatchEvent(new CustomEvent('cuidado-rolagem', { detail: { ato, i: Math.min(4, Math.max(0, Math.floor((T - t0) / 0.092))) } }));
    if (T > 5.8 && T < 7) { const v = voo(T), n = v.para === 3 ? pousadas(v.k) : v.para === 4 ? 629 : 0; if (n !== nAnt) { nAnt = n; contagem.textContent = String(n); } raiz.classList.toggle('contando', T > 5.98 && T < 6.84); } else raiz.classList.remove('contando');
    const f = T > 7.14 && T < 7.56 ? 'fora' : T > 7.72 && T < 7.96 ? 'dentro' : ''; if (f !== fase) { fase = f; ato7.dataset.fase = f; }
    cena?.pausar(T > 9.06 && T < 9.97 && $('.ato-9').getBoundingClientRect().top < 0 && $('.ato-9').getBoundingClientRect().bottom > innerHeight);
  }
  if (import.meta.env.DEV) Object.assign(window, { irT: (t: number) => { medir(); scrollTo(0, paraY(t)); } });
  addEventListener('scroll', aplicar, { passive: true }); aplicar(); aplicarFora = aplicar;
  if (location.hash.length > 1) { const id = location.hash.slice(1), el = document.getElementById(id); if (el) requestAnimationFrame(() => { medir(); scrollTo(0, id in CHEGA ? paraY(CHEGA[id]) : el.getBoundingClientRect().top + scrollY); }); }
}
let aplicarFora: () => void = () => {};

/** Liga a cena quando ela termina de carregar, no ponto em que a pessoa ja estiver. */
export function ligar(c: Controle): void {
  cena = c; medir(); aplicarFora();
  if (!suave) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') c.ponteiro((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)); }, { passive: true });
  else c.calmo();
  addEventListener('pointerdown', (e) => { if (!(e.target as HTMLElement).closest('.cartao, .duvidas, .menu')) c.tocar(e.clientX / innerWidth, 1 - e.clientY / innerHeight); }, { passive: true });
  const focar = (ato: 'rosto' | 'corpo', i: number) => c.foco(ato, FOCO[ato][i]);
  document.addEventListener('cuidado', (e) => { const { ato, i } = (e as CustomEvent).detail; focar(ato, i); });
  focar('rosto', 0); focar('corpo', 0);
}
