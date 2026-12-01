/* PWA: registra o service worker e controla o botão "Instalar app" (elemento #slot-instalar) */
(function () {
  const seguro = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if ('serviceWorker' in navigator && seguro) {
    // <base href> das páginas de loja faz 'sw.js' apontar sempre para a raiz do site
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  const jaInstalado = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (jaInstalado) return;

  let convite = null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;

  function botao(rotulo, aoClicar) {
    const slot = document.getElementById('slot-instalar');
    if (!slot || slot.firstChild) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-mostarda hover:bg-amber-500 text-marrom text-sm font-bold shadow-sm transition-colors';
    b.innerHTML = '<span aria-hidden="true">⬇</span> ' + rotulo;
    b.addEventListener('click', () => aoClicar(b));
    slot.appendChild(b);
  }

  // Android / desktop (Chrome, Edge)
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    convite = e;
    botao('Instalar app', async b => {
      convite.prompt();
      await convite.userChoice;
      convite = null;
      b.remove();
    });
  });
  window.addEventListener('appinstalled', () => { const s = document.getElementById('slot-instalar'); if (s) s.innerHTML = ''; });

  // iPhone/iPad (Safari não tem prompt automático)
  if (ios) {
    document.addEventListener('DOMContentLoaded', () => botao('Instalar app', b => {
      alert('Para instalar: toque no botão Compartilhar do Safari e escolha "Adicionar à Tela de Início".');
    }));
  }
})();
