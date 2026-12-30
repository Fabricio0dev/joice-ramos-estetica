// Pos-build do contrato de publicacao (SITE-DESIGN-SYSTEM, M13.1). Sem dependencias.
// Aplica em dist/: canonical, og:url, og:image absoluta, verificacao do Google, dados
// estruturados, robots.txt e sitemap.xml. O site sai LIBERADO para o Google; so recebe
// noindex se alguem escrever "indexar": false em site.config.json.
import { existsSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const OUT = process.env.OUT_DIR || 'dist';
const ler = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {});
const cfg = ler('site.config.json');
const empresa = ler('empresa.config.json');
const indexar = cfg.indexar !== false;
const verif = String(cfg.googleVerification || '').trim().replace(/^.*content=["']([^"']+)["'].*$/s, '$1');

// Ordem da URL: a hospedagem informa (SITE_URL no GitHub Pages) > "dominio" em
// site.config.json > Netlify (URL) > Cloudflare Pages (endereco pages.dev do projeto).
function descobrirUrl() {
  const env = process.env;
  if (env.SITE_URL) return [env.SITE_URL, 'SITE_URL'];
  if (cfg.dominio) return [cfg.dominio, 'site.config.json'];
  if (env.NETLIFY && env.URL) return [env.URL, 'Netlify'];
  if (env.CF_PAGES_URL) return [env.CF_PAGES_URL.replace(/^https:\/\/[0-9a-f]{8}\./, 'https://'), 'Cloudflare Pages'];
  return ['', 'nenhuma'];
}
let [site, origemUrl] = descobrirUrl();
site = String(site).trim().replace(/\/+$/, '');
if (site && !/^https?:\/\//.test(site)) site = `https://${site}`;

if (origemUrl === 'Cloudflare Pages') {
  console.warn(`[gerar-seo] AVISO: usando ${site}. Ao ligar o dominio proprio, preencha "dominio" em site.config.json; sem isso o Google sera mandado para o endereco pages.dev.`);
}
if (!site) {
  const msg = '[gerar-seo] URL do site desconhecida: sem ela nao existe sitemap.xml. Preencha "dominio" em site.config.json (ou a variavel SITE_URL).';
  if (process.env.CI || process.env.CF_PAGES) { console.error(`ERRO ${msg}`); process.exit(1); }
  console.warn(`AVISO ${msg} (build local: seguindo sem sitemap)`);
}

const htmls = [];
(function andar(dir) {
  for (const f of readdirSync(dir).sort()) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) andar(p);
    else if (f.endsWith('.html')) htmls.push(p);
  }
})(OUT);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const rota = (file) => relative(OUT, file).split(sep).join('/').replace(/(^|\/)index\.html$/, '$1');
const foraDoSitemap = (r) => r === '404.html' || /^google[0-9a-f]+\.html$/.test(r);

// Dados estruturados: so com dados reais. Site demonstrativo nunca declara empresa ao Google.
function dadosEstruturados() {
  const e = empresa.endereco || {};
  if (empresa.demonstracao !== false || !empresa.nomeFantasia || !site) return null;
  if (!e.rua || !e.cidade || !e.uf) return null;
  const d = {
    '@context': 'https://schema.org',
    '@type': empresa.schemaTipo || 'LocalBusiness',
    '@id': `${site}/#empresa`,
    name: empresa.nomeFantasia,
    url: `${site}/`,
    address: { '@type': 'PostalAddress', streetAddress: [e.rua, e.bairro].filter(Boolean).join(', '), addressLocality: e.cidade, addressRegion: e.uf, addressCountry: e.pais || 'BR', ...(e.cep ? { postalCode: e.cep } : {}) },
  };
  if (empresa.razaoSocial) d.legalName = empresa.razaoSocial;
  if (empresa.telefone) d.telephone = empresa.telefone;
  if (empresa.email) d.email = empresa.email;
  if (empresa.horarios?.length) d.openingHoursSpecification = empresa.horarios.map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: h.dias, opens: h.abre, closes: h.fecha }));
  return JSON.stringify(d).replace(/</g, '\\u003c');
}
const ld = dadosEstruturados();

const urls = [];
for (const file of htmls) {
  const r = rota(file);
  let html = readFileSync(file, 'utf8');
  html = html
    .replace(/\s*<meta name="robots"[^>]*>/g, '')
    .replace(/\s*<meta name="google-site-verification"[^>]*>/g, '')
    .replace(/\s*<link rel="canonical"[^>]*>/g, '')
    .replace(/\s*<meta property="og:url"[^>]*>/g, '')
    .replace(/\s*<script type="application\/ld\+json" data-gerado>.*?<\/script>/gs, '');
  const tags = [];
  if (!indexar) tags.push('<meta name="robots" content="noindex, nofollow">');
  if (verif) tags.push(`<meta name="google-site-verification" content="${esc(verif)}">`);
  if (site && !foraDoSitemap(r)) {
    const u = `${site}/${r}`;
    tags.push(`<link rel="canonical" href="${esc(u)}">`, `<meta property="og:url" content="${esc(u)}">`);
    urls.push(u);
    // O WhatsApp e as redes so mostram o cartao do link se a imagem tiver endereco completo.
    html = html.replace(/(<meta (?:property="og:image"|name="twitter:image") content=")([^"]+)(")/g,
      (m, a, img, z) => (/^https?:/.test(img) ? m : a + esc(new URL(img, `${site}/`).href) + z));
  }
  if (ld && r === '') tags.push(`<script type="application/ld+json" data-gerado>${ld}</script>`);
  if (tags.length) html = html.replace('</head>', `    ${tags.join('\n    ')}\n  </head>`);
  writeFileSync(file, html);
}

// Mesmo com noindex o rastreio fica aberto: o Google so obedece ao noindex se puder ler a pagina.
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n${site ? `\nSitemap: ${site}/sitemap.xml\n` : ''}`);
if (site) {
  writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`);
}
console.log(`[gerar-seo] google=${indexar ? 'liberado' : 'BLOQUEADO'} url=${site || '(nenhuma)'} origem=${origemUrl} paginas=${htmls.length} sitemap=${urls.length} empresa=${ld ? 'sim' : 'nao'}`);
