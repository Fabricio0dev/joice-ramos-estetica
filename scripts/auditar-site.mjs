// Auditoria do site pronto em dist/ (SITE-DESIGN-SYSTEM, M12). Sem dependencias.
// Uso: npm run auditar   |   sai com codigo 1 se houver ERRO.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, posix, relative, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const OUT = process.env.OUT_DIR || 'dist';
if (!existsSync(join(OUT, 'index.html'))) { console.error(`ERRO [auditar-site] ${OUT}/index.html não existe. Rode "npm run build" antes.`); process.exit(1); }
const cfg = existsSync('site.config.json') ? JSON.parse(readFileSync('site.config.json', 'utf8')) : {};
const empresa = existsSync('empresa.config.json') ? JSON.parse(readFileSync('empresa.config.json', 'utf8')) : {};
// Metas do sistema, em KB comprimidos (gzip), pensadas para celular lento. Mudar exige justificativa no PROJECT-REPORT.
const META = { jsInicial: 130, jsTotal: 420, css: 40, html: 60, imagem: 250, fontes: 160, ...(cfg.orcamentoKB || {}) };

const erros = [], avisos = [], ok = [];
const checar = (cond, bom, ruim, lista = erros) => (cond ? ok.push(bom) : lista.push(ruim));
const arquivos = [];
(function andar(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? andar(p) : arquivos.push(p); } })(OUT);
const rel = (p) => relative(OUT, p).split(sep).join('/');
const kb = (n) => Math.round(n / 102.4) / 10;
const gz = (p) => gzipSync(readFileSync(p)).length;
const attr = (tag, nome) => tag.match(new RegExp(`\\s${nome}=["']([^"']*)["']`))?.[1];
const existe = new Set(arquivos.map(rel));

const home = readFileSync(join(OUT, 'index.html'), 'utf8');
const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
const resolver = (href, pagina) => {
  let c = decodeURIComponent(href.split(/[?#]/)[0]);
  if (!c) return rel(pagina);
  c = c.startsWith(base) ? c.slice(base.length) : c.startsWith('/') ? c.slice(1) : posix.join(posix.dirname(rel(pagina)), c);
  c = c.replace(/^\.\//, '').replace(/^\.$/, '');
  return c === '' || c.endsWith('/') ? `${c}index.html` : c;
};

/* 1. Google */
const htmls = arquivos.filter((a) => a.endsWith('.html') && !/^(404|google[0-9a-f]+)\.html$/.test(rel(a)));
const bloqueadas = htmls.filter((h) => /<meta[^>]+name=["'](?:robots|googlebot)["'][^>]*noindex/i.test(readFileSync(h, 'utf8')));
if (cfg.indexar === false) avisos.push('"indexar": false em site.config.json: o site está escondido do Google por escolha.');
else checar(!bloqueadas.length, 'nenhuma página com noindex', `noindex em: ${bloqueadas.map(rel).join(', ')}`);
const robots = existe.has('robots.txt') ? readFileSync(join(OUT, 'robots.txt'), 'utf8') : '';
checar(robots && !/^Disallow:\s*\/\s*$/m.test(robots), 'robots.txt permite o rastreio', 'robots.txt ausente ou bloqueando o site');
const mapa = existe.has('sitemap.xml') ? readFileSync(join(OUT, 'sitemap.xml'), 'utf8') : '';
checar(mapa, 'sitemap.xml na raiz', 'sitemap.xml ausente: preencha "dominio" em site.config.json ou SITE_URL');
if (mapa) {
  const n = (mapa.match(/<loc>/g) || []).length;
  checar(n === htmls.length, `sitemap com as ${n} páginas`, `sitemap lista ${n} de ${htmls.length} páginas`);
  checar(/^Sitemap: https?:\/\//m.test(robots), 'robots.txt aponta para o sitemap', 'robots.txt não aponta para o sitemap');
}

/* 2. Cada pagina */
const titulos = new Map();
for (const h of htmls) {
  const t = readFileSync(h, 'utf8'), r = rel(h), falta = [];
  const titulo = t.match(/<title>([^<]*)<\/title>/)?.[1]?.trim();
  const desc = attr(t.match(/<meta[^>]+name=["']description["'][^>]*>/)?.[0] || '', 'content');
  if (!titulo) falta.push('title');
  else if (titulos.has(titulo)) erros.push(`${r}: mesmo título de ${titulos.get(titulo)}`);
  titulos.set(titulo, r);
  if (!desc) falta.push('description');
  if (!/<html[^>]+lang=/.test(t)) falta.push('lang');
  if (!/<meta[^>]+name=["']viewport["']/.test(t)) falta.push('viewport');
  if (!/rel=["'](?:shortcut )?icon["']/.test(t)) falta.push('favicon');
  if (!/property=["']og:title["']/.test(t)) falta.push('og:title');
  if (mapa && !/rel=["']canonical["']/.test(t)) falta.push('canonical');
  const h1 = (t.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) falta.push(`h1 único (tem ${h1})`);
  checar(!falta.length, `${r}: base completa`, `${r}: falta ${falta.join(', ')}`);
  const visivel = t.replace(/<(script|style|noscript|template)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const palavras = visivel.trim().split(' ').length;
  if (r === 'index.html') checar(palavras >= 150, `conteúdo principal no HTML (${palavras} palavras)`, `index.html tem só ${palavras} palavras sem JavaScript: pré-renderize o conteúdo`);
  if (/lorem ipsum|\{\{\w+\}\}/i.test(visivel)) erros.push(`${r}: texto provisório (lorem ipsum ou {{campo}})`);
  if (/class="pendente"/.test(t)) avisos.push(`${r}: há dados pendentes marcados na página`);
  const semAlt = (t.match(/<img\b[^>]*>/g) || []).filter((i) => !/\salt=/.test(i)).length;
  if (semAlt) erros.push(`${r}: ${semAlt} imagem(ns) sem alt`);
  const semMedida = (t.match(/<img\b[^>]*>/g) || []).filter((i) => !(/\swidth=/.test(i) && /\sheight=/.test(i))).length;
  if (semMedida) avisos.push(`${r}: ${semMedida} imagem(ns) sem width/height (a página pode pular ao carregar)`);
  for (const [, href] of t.matchAll(/\s(?:href|src)=["']([^"']+)["']/g)) {
    if (/^(https?:|mailto:|tel:|data:|blob:|#|javascript:|\/\/)/.test(href)) continue;
    if (!existe.has(resolver(href, h))) erros.push(`${r}: link quebrado ${href}`);
  }
}
const og = attr(home.match(/<meta[^>]+property=["']og:image["'][^>]*>/)?.[0] || '', 'content');
checar(og, 'imagem do link (og:image)', 'og:image ausente: o link no WhatsApp sai sem cartão');
if (og && mapa) checar(/^https?:/.test(og), 'og:image com endereço completo', 'og:image sem endereço completo');

/* 3. Paginas legais e consentimento */
const legais = ['politica-de-privacidade', 'politica-de-cookies', 'lgpd', 'termos-de-uso', 'acessibilidade', ...(empresa.comercioEletronico ? ['trocas-e-devolucoes'] : [])];
for (const l of legais) {
  if (!existe.has(`${l}/index.html`)) erros.push(`página legal ausente: ${l}`);
  else if (!new RegExp(`href=["'][^"']*${l}/?["']`).test(home)) erros.push(`a página inicial não tem link para ${l}`);
}
const opcionais = (empresa.armazenamento || []).filter((a) => a.categoria !== 'necessario');
if (opcionais.length) checar(/data-consentimento/.test(home) && /data-rejeitar/.test(home) && /data-abrir-consentimento/.test(home), 'aviso de cookies com recusa e reabertura', 'há cookies opcionais, mas falta o aviso com data-consentimento, data-rejeitar e data-abrir-consentimento');
const codigo = arquivos.filter((a) => /\.(html|js|css)$/.test(a)).map((a) => readFileSync(a, 'utf8')).join('\n');
const TERCEIROS = { 'Google Fonts': /fonts\.(?:googleapis|gstatic)\.com/, 'Google Analytics/Tag Manager': /googletagmanager\.com|google-analytics\.com/, 'Meta Pixel': /connect\.facebook\.net/, 'YouTube incorporado': /youtube(?:-nocookie)?\.com\/embed/, 'Google Maps incorporado': /google\.com\/maps\/embed|maps\.googleapis\.com/, 'CDN pública': /cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com/ };
for (const [n, re] of Object.entries(TERCEIROS)) if (re.test(codigo)) (/Analytics|Pixel/.test(n) && !opcionais.length ? erros : avisos).push(`${n}: envia dados do visitante a terceiros. Hospede no próprio site ou declare e peça consentimento.`);

/* 4. Segredos */
const SEGREDO = /ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk-[A-Za-z0-9_-]{24,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY-----/;
checar(!SEGREDO.test(codigo), 'nenhuma chave secreta no código publicado', 'possível chave secreta no código publicado');

/* 5. Peso para celular lento */
const iniciais = new Set();
for (const m of home.matchAll(/<(?:script|link)\b[^>]*>/g)) {
  const alvo = /^<script/.test(m[0]) ? attr(m[0], 'src') : /rel=["']modulepreload["']/.test(m[0]) ? attr(m[0], 'href') : null;
  if (alvo && !/^https?:/.test(alvo)) iniciais.add(resolver(alvo, join(OUT, 'index.html')));
}
const soma = (lista) => lista.reduce((n, a) => n + (existsSync(a) ? gz(a) : 0), 0);
const ext = (...e) => arquivos.filter((a) => e.includes(extname(a).toLowerCase()));
const medir = (nome, bytes, meta) => checar(kb(bytes) <= meta, `${nome}: ${kb(bytes)} KB (meta ${meta})`, `${nome}: ${kb(bytes)} KB passa da meta de ${meta} KB`);
medir('JavaScript inicial', soma([...iniciais].map((i) => join(OUT, i))), META.jsInicial);
medir('JavaScript total', soma(ext('.js', '.mjs')), META.jsTotal);
medir('CSS', soma(ext('.css')), META.css);
medir('HTML inicial', gz(join(OUT, 'index.html')), META.html);
medir('Fontes', ext('.woff2', '.woff', '.ttf', '.otf').reduce((n, a) => n + statSync(a).size, 0), META.fontes);
for (const i of ext('.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif')) if (kb(statSync(i).size) > META.imagem) erros.push(`imagem pesada: ${rel(i)} (${kb(statSync(i).size)} KB, meta ${META.imagem})`);
if (ext('.ttf', '.otf').length) avisos.push('há fonte .ttf/.otf: converta para .woff2');

for (const o of ok) console.log(`  ok     ${o}`);
for (const a of avisos) console.log(`  AVISO  ${a}`);
for (const e of erros) console.log(`  ERRO   ${e}`);
console.log(`\n[auditar-site] ${ok.length} ok, ${avisos.length} avisos, ${erros.length} erros`);
process.exit(erros.length ? 1 : 0);
