// Mede o site como um celular lento: tela 390x844, processador 4x mais lento (a mesma
// referencia do Lighthouse para celular) e rede 4G fraca. CPU=6 simula um aparelho muito fraco.
// Usa o Chrome ou o Edge ja instalado, sem dependencias. Leva cerca de 30 s.
// Uso: node scripts/medir-celular.mjs http://localhost:4173/ [captura.png]
// Limite: e simulacao. Nao substitui o teste num aparelho real, e o INP so existe com visitantes reais.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const alvo = process.argv[2];
if (!alvo) { console.error('Informe a URL. Ex.: node scripts/medir-celular.mjs http://localhost:4173/'); process.exit(2); }
const cpu = Number(process.env.CPU) || 4;
const PF = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
const candidatos = [process.env.CHROME_PATH, ...PF.map((p) => join(p, 'Google/Chrome/Application/chrome.exe')), ...PF.map((p) => join(p, 'Microsoft/Edge/Application/msedge.exe')), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const exe = candidatos.find((c) => existsSync(c));
if (!exe) { console.error('Chrome ou Edge não encontrado. Defina CHROME_PATH.'); process.exit(2); }

const perfil = mkdtempSync(join(tmpdir(), 'medir-celular-'));
const nav = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function fechar(codigo) {
  const saiu = new Promise((r) => nav.once('exit', r));
  nav.kill();
  await Promise.race([saiu, esperar(4000)]);
  for (let i = 0; i < 5; i++) { try { rmSync(perfil, { recursive: true, force: true }); break; } catch { await esperar(400); } }
  process.exit(codigo);
}
const limite = setTimeout(() => { console.error('Tempo esgotado (90 s).'); fechar(2); }, 90000);

const ws = await new Promise((ok, falha) => {
  let txt = '';
  nav.stderr.on('data', (d) => { txt += d; const m = txt.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
  nav.once('exit', () => falha(new Error('o navegador fechou antes de abrir')));
}).catch((e) => { console.error(e.message); return null; });
if (!ws) await fechar(2);

const s = new WebSocket(ws);
await new Promise((r) => s.addEventListener('open', r, { once: true }));
let id = 0, sessao;
const espera = new Map(), ouvintes = [];
s.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id) { const p = espera.get(d.id); espera.delete(d.id); d.error ? p[1](new Error(d.error.message)) : p[0](d.result); } else ouvintes.forEach((o) => o(d)); });
const cmd = (method, params = {}) => new Promise((a, b) => { const i = ++id; espera.set(i, [a, b]); s.send(JSON.stringify({ id: i, method, params, sessionId: sessao })); });
const js = async (expression) => (await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;

const { targetInfos } = await cmd('Target.getTargets');
({ sessionId: sessao } = await cmd('Target.attachToTarget', { targetId: targetInfos.find((t) => t.type === 'page').targetId, flatten: true }));

let bytes = 0, pedidos = 0, carregou = false;
const falhas = [], console_ = [];
ouvintes.push((d) => {
  if (d.method === 'Network.loadingFinished') { bytes += d.params.encodedDataLength; pedidos++; }
  if (d.method === 'Network.responseReceived' && d.params.response.status >= 400) falhas.push(`${d.params.response.status} ${d.params.response.url}`);
  if (d.method === 'Runtime.exceptionThrown') console_.push(d.params.exceptionDetails.exception?.description?.split('\n')[0] || d.params.exceptionDetails.text);
  if (d.method === 'Page.loadEventFired') carregou = true;
});
await cmd('Page.enable'); await cmd('Network.enable'); await cmd('Runtime.enable');
await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await cmd('Emulation.setTouchEmulationEnabled', { enabled: true });
await cmd('Emulation.setCPUThrottlingRate', { rate: cpu });
await cmd('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 });
await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__m = { lcp: 0, el: '', cls: 0, tbt: 0, longas: [] };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) { __m.lcp = e.startTime; __m.el = e.element ? e.element.tagName.toLowerCase() + (e.element.className && typeof e.element.className === 'string' ? '.' + e.element.className.split(' ')[0] : '') : (e.url || ''); } }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) __m.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) { __m.tbt += Math.max(0, e.duration - 50); __m.longas.push(Math.round(e.startTime) + ' ms: ' + Math.round(e.duration) + ' ms'); } }).observe({ type: 'longtask', buffered: true });` });

await cmd('Page.navigate', { url: alvo });
for (let t = 0; t < 45000 && !carregou; t += 200) await esperar(200);
await esperar(4000);
const inicio = await js('JSON.stringify({ ...__m, nivel: document.documentElement.dataset.nivel || "-", altura: document.documentElement.scrollHeight, sobra: document.documentElement.scrollWidth - innerWidth })').then(JSON.parse);
const bytesIniciais = bytes;
if (process.argv[3]) writeFileSync(process.argv[3], Buffer.from((await cmd('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

// Rola a pagina toda em ~8 s e mede os quadros.
const rolagem = await js(`new Promise((ok) => { const dts = []; const fim = document.documentElement.scrollHeight - innerHeight; const t0 = performance.now(); let a = t0;
  (function q(t) { dts.push(t - a); a = t; const p = Math.min(1, (t - t0) / 8000); scrollTo({ top: fim * p, behavior: 'instant' }); if (p < 1) requestAnimationFrame(q); else { dts.shift(); dts.sort((x, y) => x - y); ok(JSON.stringify({ mediana: dts[dts.length >> 1], p95: dts[Math.floor(dts.length * .95)], cls: __m.cls })); } })(t0); })`).then(JSON.parse);

const linha = (nome, valor, bom, meta) => { console.log(`  ${bom ? 'ok    ' : 'ACIMA '} ${nome.padEnd(34)} ${valor.padEnd(14)} meta ${meta}`); return bom; };
console.log(`\nCelular lento simulado (processador ${cpu}x mais lento): ${alvo}\nNível escolhido pelo site: ${inicio.nivel}\n`);
const r = [
  linha('Conteúdo principal (LCP)', `${(inicio.lcp / 1000).toFixed(2)} s`, inicio.lcp > 0 && inicio.lcp <= 2500, '2,5 s'),
  linha('Página sem pulos (CLS)', rolagem.cls.toFixed(3), rolagem.cls <= 0.1, '0,1'),
  linha('Travamento ao abrir (TBT)', `${Math.round(inicio.tbt)} ms`, inicio.tbt <= 200, '200 ms'),
  linha('Baixado ao abrir', `${Math.round(bytesIniciais / 1024)} KB`, bytesIniciais <= 900 * 1024, '900 KB'),
  linha('Rolagem (quadro típico)', `${(1000 / rolagem.mediana).toFixed(0)} qps`, rolagem.mediana <= 34, '30 qps'),
  linha('Sem rolagem lateral', `${inicio.sobra} px`, inicio.sobra <= 0, '0 px'),
  linha('Sem erros de arquivo ou código', String(falhas.length + console_.length), falhas.length + console_.length === 0, '0'),
];
console.log(`\n  maior elemento: ${inicio.el} | pedidos: ${pedidos} | total após rolar: ${Math.round(bytes / 1024)} KB`);
if (inicio.longas.length) console.log(`  tarefas longas (início: duração): ${inicio.longas.join(' | ')}`);
for (const f of [...falhas, ...console_].slice(0, 6)) console.log(`  -> ${f}`);
clearTimeout(limite);
s.close();
await fechar(r.every(Boolean) ? 0 : 1);
