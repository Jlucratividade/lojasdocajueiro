/* Service worker da Galeria do Cajueiro.
   - Instalação: guarda o "esqueleto" do site (lista gerada por gerar-paginas.js em sw-lista.js)
   - Páginas: tenta a rede primeiro; sem internet, usa a cópia guardada
   - Demais arquivos (CSS, JS, dados, imagens, Tailwind e fontes): usa a cópia e atualiza em segundo plano
   - Streams de rádio e áudio nunca são interceptados */
importScripts('sw-lista.js'); // define self.VERSAO e self.PRECACHE

const CACHE = 'cajueiro-' + self.VERSAO;

self.addEventListener('install', evento => {
  evento.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Item que falhar não derruba a instalação inteira
    await Promise.allSettled(self.PRECACHE.map(url => cache.add(new Request(url, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', evento => {
  evento.waitUntil((async () => {
    for (const nome of await caches.keys()) {
      if (nome.startsWith('cajueiro-') && nome !== CACHE) await caches.delete(nome);
    }
    await self.clients.claim();
  })());
});

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const guardado = await cache.match(req);
  const rede = fetch(req).then(resp => {
    if (resp && (resp.ok || resp.type === 'opaque')) cache.put(req, resp.clone());
    return resp;
  }).catch(() => null);
  return guardado || (await rede) || Response.error();
}

async function redePrimeiro(req) {
  const cache = await caches.open(CACHE);
  try {
    const resp = await fetch(req);
    if (resp && resp.ok) cache.put(req, resp.clone());
    return resp;
  } catch (_) {
    return (await cache.match(req, { ignoreSearch: true })) ||
           (await cache.match(new URL('./', self.registration.scope).href)) ||
           Response.error();
  }
}

/* Dados versionados (dados/...?v=carimbo): a URL só muda quando vence o prazo de atualização,
   então a cópia exata guardada vale; se não houver, busca na rede (e apaga as versões antigas). */
async function dadosVersionados(req, url) {
  const cache = await caches.open(CACHE);
  const exato = await cache.match(req);
  if (exato) return exato;
  try {
    const resp = await fetch(req);
    if (resp && resp.ok) {
      for (const k of await cache.keys()) {
        const u = new URL(k.url);
        if (u.pathname === url.pathname && k.url !== req.url) await cache.delete(k);
      }
      await cache.put(req, resp.clone());
    }
    return resp;
  } catch (_) {
    return (await cache.match(req, { ignoreSearch: true })) || Response.error();
  }
}

const EXTERNOS_PERMITIDOS = ['cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('fetch', evento => {
  const req = evento.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  if (['audio', 'video'].includes(req.destination)) return;

  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    const versionado = url.pathname.includes('/dados/') && url.searchParams.has('v');
    evento.respondWith(req.mode === 'navigate' ? redePrimeiro(req)
      : versionado ? dadosVersionados(req, url) : staleWhileRevalidate(req));
  } else if (EXTERNOS_PERMITIDOS.includes(url.hostname)) {
    evento.respondWith(staleWhileRevalidate(req));
  }
  // qualquer outra origem (streams, WhatsApp, Instagram...) segue direto para a rede
});
