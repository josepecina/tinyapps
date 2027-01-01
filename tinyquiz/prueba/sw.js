// TinyQuiz · la app instalada vive en el móvil. Cada archivo se guarda con su HUELLA (archivos.json): si no ha cambiado, sale del móvil al instante, sin preguntar a la red; si ha cambiado, se baja solo ese.
const C = 'tinyquiz-r10', B = self.registration.scope; let M = null, pide = null;
const lista = () => pide ||= fetch(B + 'archivos.json', { cache: 'no-store' }).then((r) => r.json()).then(async (j) => { M = j; await (await caches.open(C)).put(B + 'archivos.json', new Response(JSON.stringify(j))); return j; }).catch(async () => { const r = await caches.match(B + 'archivos.json'); return (M = r ? await r.json() : {}); }).finally(() => setTimeout(() => { pide = null; }, 15000));
const llave = (r, h) => B + r + '?h=' + h;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('tinyquiz') && x !== C).map((x) => caches.delete(x)))).then(() => clients.claim())));
async function uno(r) {
  const h = M?.[r]?.[0]; if (!h) return null; const c = await caches.open(C), k = llave(r, h), g = await c.match(k); if (g) return g;
  const n = await fetch(B + r + '?h=' + h, { cache: 'reload' }); if (n.ok) await c.put(k, n.clone()); return n;
}
self.addEventListener('fetch', (e) => {
  const u = e.request.url.split('?')[0]; if (e.request.method !== 'GET' || !u.startsWith(B) || e.request.headers.has('range')) return; const r = decodeURIComponent(u.slice(B.length));
  if (e.request.mode === 'navigate' && !r.startsWith('assets/')) { e.respondWith((async () => { const c = await caches.open(C); try { const g = await c.match(B + 'inicio'), red = Promise.all([fetch(e.request, { cache: 'no-cache' }), lista()]).then(([n]) => { if (n.ok) c.put(B + 'inicio', n.clone()); return n; }); return await (g ? Promise.race([red, new Promise((ok) => setTimeout(() => ok(g), 2500))]) : red); } catch { return (await c.match(B + 'inicio')) || Response.error(); } })()); return; }
  e.respondWith((async () => { if (!M) await lista(); try { const x = await uno(r); if (x) return x; const n = await fetch(e.request, { cache: 'no-cache' }); if (n.ok) (await caches.open(C)).put(u, n.clone()); return n; } catch { return (await caches.match(u)) || (await caches.match(e.request, { ignoreSearch: true })) || Response.error(); } })());
});
/** Guarda en segundo plano todo lo que falte (de tres en tres) y tira las huellas viejas. */
let guardando = null; self.addEventListener('message', (e) => { if (/^guarda/.test(e.data)) e.waitUntil(guardando ||= (async () => {
  await lista(); const c = await caches.open(C), k = new Set((await c.keys()).map((x) => x.url)), q = Object.entries(M).filter(([r]) => !r.startsWith('canvaskit/') || r.includes('chromium') === (e.data === 'guarda1')).filter(([r, [h]]) => !k.has(new Request(llave(r, h)).url)).map(([r]) => r); const obrero = async () => { while (q.length) try { await uno(q.shift()); } catch { } }; await Promise.all([obrero(), obrero(), obrero()]);
  const bien = new Set(Object.entries(M).map(([r, [h]]) => new Request(llave(r, h)).url)); for (const x of await c.keys()) if (x.url.includes('?h=') && !bien.has(x.url)) await c.delete(x);
})().finally(() => { guardando = null; })); });
