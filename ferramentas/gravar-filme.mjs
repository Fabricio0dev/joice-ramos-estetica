// Grava o filme da cena (src/filme-mapa.ts) em public/filme/m (em pe) e public/filme/p (deitado).
// Uso: npm run dev -- --port 5180   e, em outra janela:   node ferramentas/gravar-filme.mjs m   (ou p)
// Refaca sempre que a cena mudar. Usa o Chrome ou o Edge ja instalado.
import { spawn } from 'node:child_process'; import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const qual = process.argv[2] === 'p' ? 'p' : 'm', [w, h, lw, lh, q] = qual === 'm' ? [412, 893, 480, 1040, 0.62] : [1280, 720, 960, 540, 0.6];
const PF = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
const exe = [process.env.CHROME_PATH, ...PF.map((p) => join(p, 'Google/Chrome/Application/chrome.exe')), ...PF.map((p) => join(p, 'Microsoft/Edge/Application/msedge.exe')), '/usr/bin/google-chrome'].filter(Boolean).find((c) => existsSync(c));
const perfil = mkdtempSync(join(tmpdir(), 'filme-')), nav = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const fim = async (c) => { const s = new Promise((r) => nav.once('exit', r)); nav.kill(); await Promise.race([s, new Promise((r) => setTimeout(r, 3000))]); try { rmSync(perfil, { recursive: true, force: true }); } catch { /* o sistema limpa depois */ } process.exit(c); };
const ws = await new Promise((ok) => { let t = ''; nav.stderr.on('data', (d) => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); }), s = new WebSocket(ws); await new Promise((r) => s.addEventListener('open', r, { once: true }));
let id = 0, sessao; const fila = new Map(); s.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id) { const p = fila.get(d.id); fila.delete(d.id); d.error ? p[1](new Error(d.error.message)) : p[0](d.result); } });
const cmd = (method, params = {}) => new Promise((a, b) => { const i = ++id; fila.set(i, [a, b]); s.send(JSON.stringify({ id: i, method, params, sessionId: sessao })); });
const js = async (expression) => { const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
const { targetInfos } = await cmd('Target.getTargets'); ({ sessionId: sessao } = await cmd('Target.attachToTarget', { targetId: targetInfos.find((t) => t.type === 'page').targetId, flatten: true }));
await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
await cmd('Page.navigate', { url: 'http://localhost:5180/ferramentas/quadros.html?nivel=alto&escala=2&am=4' });
for (let i = 0; i < 80 && !(await js('!!(window.ok||window.erro)').catch(() => 0)); i++) await new Promise((r) => setTimeout(r, 250));
await new Promise((r) => setTimeout(r, 4000)); const erro = await js('window.erro||""'); if (erro) { console.error(erro); await fim(1); }
const n = await js(`(async()=>{ const m=await import('/src/filme-mapa.ts'); Object.assign(window,m); passe.u.uGrao.value=0; const cv=document.getElementById('c'), f=window.sai=document.createElement('canvas'); f.width=${lw}; f.height=${lh}; const x=f.getContext('2d'); x.imageSmoothingQuality='high'; let foco='';
  const F={rosto:[[.36,-.12,.56],[0,.42,.78],[-.36,-.14,.56],[.30,-.44,.48],[.36,.12,.58]],corpo:[[0,1.12,.02],[0,.52,.16],[.52,1.75,0],[.10,.92,.12],[0,-.35,.55]]};
  window.tirar=(i)=>new Promise(r=>{ const T=QUADROS[i]; let k=3; for(const [a,t0] of [['rosto',4.3],['corpo',5.3]]) if(T>t0-.3&&T<t0+.6){ const j=Math.min(4,Math.max(0,Math.floor((T-t0)/.092))); c.foco(a,F[a][j]); if(foco!==a+j){foco=a+j;k=30;} }
    c.fixar(T,relogioDo(T)); let v=0; c.aoQuadro(()=>{ if(++v<k) return; c.aoQuadro(()=>{}); x.drawImage(cv,0,0,${lw},${lh}); r(f.toDataURL('image/webp',${q}).split(',')[1]); }); });
  await tirar(0); return QUADROS.length; })()`);
const dir = join('public', 'filme', qual); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); let bytes = 0;
for (let i = 0; i < n; i++) { const b = Buffer.from(await js(`tirar(${i})`), 'base64'); bytes += b.length; writeFileSync(join(dir, `${String(i).padStart(3, '0')}.webp`), b); }
console.log(`${n} quadros em ${dir}, ${(bytes / 1048576).toFixed(2)} MB, ${(bytes / n / 1024).toFixed(1)} KB em media`); await fim(0);
