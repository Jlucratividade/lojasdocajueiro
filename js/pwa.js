/* PWA: registra o service worker e controla o "Instalar app".
   Dois pontos de entrada, os dois só aparecem quando a instalação é possível:
     [data-instalar-faixa]  faixa à vista, com botão e "×" (some por 7 dias se o visitante fechar)
     [data-instalar]        item de menu / botão avulso
   Depois de montar a tela, chame PWA.atualizar() para a faixa aparecer. */
(function () {
  if ('serviceWorker' in navigator && window.isSecureContext)
    navigator.serviceWorker.register('sw.js').catch(() => {});

  const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);   // iPad novo se apresenta como Mac
  const CHAVE = 'cajueiro-faixa-instalar', DIAS = 7;
  let convite = window.__convitePWA || null;   // Android / computador (Chrome, Edge); parceiro.html guarda o evento cedo

  const estilo = document.createElement('style');
  estilo.textContent = `
.pwa-faixa{display:flex;align-items:center;gap:10px;margin:10px 12px 0;padding:10px 6px 10px 10px;background:var(--verde-claro,#e4f5ea);border:1px solid rgba(15,95,77,.2);border-radius:14px;color:var(--verde-esc,#0b4a3c);font:500 13px/1.3 Inter,system-ui,sans-serif}
.pwa-ic{flex:none;width:38px;height:38px;border-radius:11px;background:var(--verde,#0f5f4d);color:#fff;display:grid;place-items:center}
.pwa-tx{flex:1;min-width:0}.pwa-tx b{display:block;font-size:14px}.pwa-tx small{display:block;opacity:.85}
.pwa-bt{flex:none;min-height:40px;padding:0 16px;border:0;border-radius:999px;background:var(--verde,#0f5f4d);color:#fff;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}
.pwa-x{flex:none;width:36px;height:40px;border:0;background:none;color:inherit;font-size:22px;line-height:1;cursor:pointer;opacity:.7}
.pwa-bt:focus-visible,.pwa-x:focus-visible{outline:3px solid #2ee66b;outline-offset:2px}
[data-instalar][hidden],[data-instalar-faixa][hidden]{display:none!important}`;   /* sem isto, ".menu a{display:block}" ignora o hidden */
  document.head.appendChild(estilo);

  const ICONE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>';
  const faixaHtml = nativo => `
    <div class="pwa-faixa" role="region" aria-label="Instalar o app">
      <span class="pwa-ic">${ICONE}</span>
      <span class="pwa-tx"><b>Instale o app da Galeria</b><small>${nativo ? 'Abre mais rápido e funciona sem internet.' : 'No iPhone: Compartilhar › Adicionar à Tela de Início.'}</small></span>
      <button type="button" class="pwa-bt" data-instalar>${nativo ? 'Instalar' : 'Como instalar'}</button>
      <button type="button" class="pwa-x" data-fechar-faixa aria-label="Fechar aviso">×</button>
    </div>`;

  const fechada = () => { try { const t = +localStorage.getItem(CHAVE); return !!t && Date.now() - t < DIAS * 864e5; } catch (e) { return false; } };

  const atualizar = () => {
    const pode = !instalado && !!(convite || ios);
    document.querySelectorAll('[data-instalar]').forEach(el => el.hidden = !pode);
    document.querySelectorAll('[data-instalar-faixa]').forEach(f => {
      const modo = convite ? 'n' : 'i';
      if (f.dataset.modo !== modo) { f.innerHTML = faixaHtml(!!convite); f.dataset.modo = modo; }
      f.hidden = !pode || fechada();
    });
  };

  addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; window.__convitePWA = e; atualizar(); });
  addEventListener('appinstalled', () => { convite = null; window.__convitePWA = null; atualizar(); });
  document.addEventListener('click', async e => {
    if (e.target.closest('[data-fechar-faixa]')) {
      try { localStorage.setItem(CHAVE, String(Date.now())); } catch (err) {}
      return atualizar();
    }
    if (!e.target.closest('[data-instalar]')) return;
    e.preventDefault();
    if (convite) { convite.prompt(); await convite.userChoice; convite = null; window.__convitePWA = null; atualizar(); }
    else alert('Para instalar: toque em Compartilhar no Safari e escolha "Adicionar à Tela de Início".');
  });
  window.PWA = { atualizar };
  atualizar();                                  // faixas que já estão na página
})();
