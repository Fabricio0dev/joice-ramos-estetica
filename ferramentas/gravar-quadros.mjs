// Recebe imagens da pagina de prova (so localhost) e grava na pasta indicada.
import { createServer } from 'node:http'; import { writeFileSync } from 'node:fs'; import { join, basename } from 'node:path';
const dir = process.argv[2];
createServer((q, s) => { s.setHeader('Access-Control-Allow-Origin', 'http://localhost:5180'); s.setHeader('Access-Control-Allow-Headers', '*'); if (q.method !== 'POST') return s.end(); const p = []; q.on('data', (d) => p.push(d)); q.on('end', () => { const n = basename(new URL(q.url, 'http://x').pathname); writeFileSync(join(dir, n), Buffer.concat(p)); s.end('ok'); }); }).listen(5199, '127.0.0.1', () => console.log('pronto'));
