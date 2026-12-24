// Gera dist/sw.js com a lista de arquivos. Tudo é guardado na primeira visita; depois o app abre sem internet.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const raiz = 'dist', arqs = []; (function anda(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? anda(p) : arqs.push(path.relative(raiz, p).replaceAll('\\', '/')); } })(raiz);
const opcional = (f) => f.startsWith('motor/antigo/'); // baixado só se o aparelho precisar
const lista = arqs.filter((f) => f !== 'sw.js' && !opcional(f) && !/\.woff$|LICENCA|package\.json$/.test(f)); const h = crypto.createHash('sha256'); for (const f of lista) h.update(f).update(fs.readFileSync(path.join(raiz, f))); const v = h.digest('hex').slice(0, 12);
fs.writeFileSync(path.join(raiz, 'sw.js'), `const V='xadrez-${v}',A=${JSON.stringify(['./', ...lista.filter((f) => f !== 'index.html')])};
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(A.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('xadrez-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
const alvo=e.request.mode==='navigate'?new URL('./',self.registration.scope).href:e.request;
e.respondWith(caches.match(alvo,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(f=>{if(f.ok){const c=f.clone();caches.open(V).then(x=>x.put(e.request,c));}return f;})));});
`); console.log('service worker', v, lista.length, 'arquivos', (lista.reduce((s, f) => s + fs.statSync(path.join(raiz, f)).size, 0) / 1e6).toFixed(1), 'MB');
