/* Service worker da Galeria do Cajueiro.
   Com internet, busca sempre na rede (preços e contratos nunca ficam velhos) e guarda uma cópia.
   Sem internet, usa a cópia. Rádio e sites de fora não são interceptados.
   Arquivo novo em ESQUELETO? Aumente o número de CACHE.

   Imagens do Cloudinary: depois da primeira vez, ficam guardadas no aparelho por IMG_HORAS e não
   são pedidas de novo ao Cloudinary (economiza a cota dele). O endereço de cada imagem leva a versão
   (/v123.../), então foto trocada = endereço novo = baixa de novo na hora. */
const CACHE = 'cajueiro-v33';
const IMG = 'imagens-cajueiro-v1';      // fora do prefixo "cajueiro-": o "activate" não apaga ao subir o CACHE
const IMG_HOSTS = ['res.cloudinary.com'];
const IMG_HORAS = 24 * 7;               // por quanto tempo a cópia vale sem perguntar ao Cloudinary (mínimo desejado: 24)
const IMG_MAX = 200;                    // máximo de imagens guardadas; as mais antigas saem primeiro
const ESQUELETO = [
  "./",
  "index.html",
  "parceiro.html",
  "cadastro.html",
  "termos.html",
  "politica.html",
  "manifest.webmanifest",
  "lojas.json",
  "lojas-resumo.json",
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
  "css/fundo.css",
  "css/legal.css",
  "css/responsivo.css",
  "css/selos.css",
  "js/apresentacao.js",
  "js/aviso.js",
  "js/avisos.js",
  "js/comum.js",
  "js/contador.js",
  "js/contratos.js",
  "js/dados-legais.js",
  "js/fundo.js",
  "js/loja-banco.js",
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

async function guardarImagem(cache, chave, resp) {
  await cache.put(chave, resp);
  const todas = await cache.keys();
  for (const k of todas.slice(0, Math.max(0, todas.length - IMG_MAX))) await cache.delete(k);
}

/* cópia fresca → usa sem ir à rede; vencida ou ausente → busca e renova; sem internet → usa a vencida */
async function imagem(e, req) {
  const cache = await caches.open(IMG);
  const chave = req.url;
  const guardada = await cache.match(chave);
  const idade = guardada ? Date.now() - Number(guardada.headers.get('x-guardado-em') || 0) : Infinity;
  if (guardada && idade < IMG_HORAS * 36e5) return guardada;
  try {
    /* mode "cors": a resposta pode ser lida e guardada sem o peso de uma resposta "opaca" na cota */
    const resp = await fetch(chave, { mode: 'cors', credentials: 'omit' });
    if (resp.ok) {
      const copia = resp.clone();
      e.waitUntil(copia.blob().then(b => guardarImagem(cache, chave, new Response(b, {
        status: 200,
        headers: { 'content-type': resp.headers.get('content-type') || 'image/jpeg', 'x-guardado-em': String(Date.now()) }
      }))));
    }
    return resp;
  } catch (_) {
    if (guardada) return guardada;
    try { return await fetch(req); } catch (__) { return Response.error(); }   // sem CORS ou sem rede: pedido original
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range') || ['audio', 'video'].includes(req.destination)) return;
  if (req.destination === 'image' && IMG_HOSTS.includes(new URL(req.url).hostname)) { e.respondWith(imagem(e, req)); return; }
  if (new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const resp = await fetch(req);
      if (resp.status === 200) e.waitUntil(cache.put(req, resp.clone()));
      return resp;
    } catch (_) {
      const u = new URL(req.url);
      return (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true })) ||
             (req.mode === 'navigate' && u.pathname.replace(/\/$/, '').endsWith('/parceiro') && await cache.match('parceiro.html')) ||   // loja ainda não visitada, sem internet: a casca abre e usa o que estiver guardado
             (req.mode === 'navigate' && await cache.match('./')) || Response.error();
    }
  })());
});

/* ===== Avisos (push) =====
   O Worker só "toca a campainha" (push sem texto). Aqui o app pergunta qual é o aviso atual e mostra. */
const URL_AVISO = 'https://cajueiro-push.jlucratividade.workers.dev/aviso';

self.addEventListener('push', e => e.waitUntil((async () => {
  let aviso = {};
  try {
    const r = await fetch(URL_AVISO, { cache: 'no-store' });
    if (r.ok) aviso = await r.json();
  } catch (_) {}
  await self.registration.showNotification(aviso.titulo || 'Galeria do Cajueiro', {
    body: aviso.texto || 'Tem novidade na Galeria. Toque para ver.',
    icon: 'img/icone-192.png',
    badge: 'img/icone-192.png',
    tag: 'cajueiro-aviso',
    data: { url: aviso.url || './' },
    ...(aviso.imagem ? { image: aviso.imagem } : {})   // imagem grande: Chrome/Edge mostram; o iPhone ignora
  });
})()));

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    let alvo = new URL('./', self.registration.scope).href;
    try {
      const u = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope);
      if (u.origin === location.origin) alvo = u.href;      // só abre páginas do próprio site
    } catch (_) {}
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const j of janelas) {
      if ('focus' in j) { await j.focus(); if ('navigate' in j) { try { await j.navigate(alvo); } catch (_) {} } return; }
    }
    await self.clients.openWindow(alvo);
  })());
});
