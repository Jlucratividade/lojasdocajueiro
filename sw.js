/* Service worker da Galeria do Cajueiro.
   Com internet, busca sempre na rede (preços e contratos nunca ficam velhos) e guarda uma cópia.
   Sem internet, usa a cópia. Rádio e sites de fora não são interceptados.
   Arquivo novo em ESQUELETO? Aumente o número de CACHE. */
const CACHE = 'cajueiro-v4';
const ESQUELETO = [
  "./",
  "index.html",
  "parceiro.html",
  "cadastro.html",
  "termos.html",
  "politica.html",
  "manifest.webmanifest",
  "lojas.json",
  "anuncios.json",
  "dados-legais.json",
  "paginas/botAtendimento.html",
  "paginas/carrinho.html",
  "paginas/catalogo.html",
  "paginas/index.html",
  "paginas/links.html",
  "paginas/loja.html",
  "paginas/sobre.html",
  "paginas/webradio.html",
  "css/comum.css",
  "css/fonte.css",
  "css/legal.css",
  "css/responsivo.css",
  "css/selos.css",
  "js/aviso.js",
  "js/comum.js",
  "js/contratos.js",
  "js/dados-legais.js",
  "js/pwa.js",
  "js/rastreador-visitas.js",
  "fontes/inter-latin-wght.woff2",
  "img/anuncios/exemplo-1.jpg",
  "img/anuncios/exemplo-2.jpg",
  "img/apple-touch-icon.png",
  "img/icone-192.png",
  "img/icone-512.png",
  "img/icone-maskable-512.png"
];

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(ESQUELETO.map(u => cache.add(new Request(u, { cache: 'reload' }))));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const nome of await caches.keys())
    if (nome.startsWith('cajueiro-') && nome !== CACHE) await caches.delete(nome);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range') || ['audio', 'video'].includes(req.destination)) return;
  if (new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const resp = await fetch(req);
      if (resp.status === 200) e.waitUntil(cache.put(req, resp.clone()));
      return resp;
    } catch (_) {
      return (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true })) ||
             (req.mode === 'navigate' && await cache.match('./')) || Response.error();
    }
  })());
});
