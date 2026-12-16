/* PWA: registra o service worker e controla o item "Instalar app" (elementos [data-instalar]) */
(function () {
  if ('serviceWorker' in navigator && window.isSecureContext)
    navigator.serviceWorker.register('sw.js').catch(() => {});

  const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  let convite = null;                       // Android / computador (Chrome, Edge)

  const atualizar = () => document.querySelectorAll('[data-instalar]')
    .forEach(el => el.hidden = instalado || !(convite || ios));

  addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; atualizar(); });
  addEventListener('appinstalled', () => { convite = null; atualizar(); });
  document.addEventListener('click', async e => {
    if (!e.target.closest('[data-instalar]')) return;
    e.preventDefault();
    if (convite) { convite.prompt(); await convite.userChoice; convite = null; atualizar(); }
    else alert('Para instalar: toque em Compartilhar no Safari e escolha "Adicionar à Tela de Início".');
  });
  window.PWA = { atualizar };
})();
