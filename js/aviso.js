/* Coloca o aviso junto de todo botão ou link de WhatsApp, inclusive os criados depois que a página abre. */
(function () {
  const TEXTO = 'Não se atende chamadas, apenas mensagens.';
  const css = document.createElement('style');
  css.textContent = '.aviso-zap{display:block;width:100%;margin:6px 0 8px;font-size:12.5px;line-height:1.35;font-weight:400;text-align:center;opacity:.8;white-space:normal}';
  document.head.appendChild(css);

  const aviso = () => Object.assign(document.createElement('small'), { className: 'aviso-zap', textContent: TEXTO });

  function marcar() {
    document.querySelectorAll('a[href*="wa.me/"], a.btn.wa, #enviar').forEach(el => {
      if (el.matches('.ib-top, .slide, .loja')) return;          // ícones, anúncios e cartões: sem texto
      if (el.matches('.lk')) {                                  // lista de links: dentro do próprio item
        const tx = el.querySelector('.tx');
        if (tx && !tx.querySelector('.aviso-zap')) { const a = aviso(); a.style.cssText = 'margin:2px 0 0;text-align:left'; tx.appendChild(a); }
        return;
      }
      const alvo = el.closest('.menu, .acoes, .chips') || (el.matches('.btn, .bb') ? el : null);
      if (!alvo) return;                                        // link no meio de um texto
      if (alvo.matches('.menu')) {
        if (!alvo.querySelector('.aviso-zap')) { const a = aviso(); a.style.cssText = 'padding:4px 14px;margin:0'; alvo.appendChild(a); }
        return;
      }
      // um único aviso por grupo de botões seguidos
      const pai = alvo.parentElement;
      if (!pai.querySelector(':scope > .aviso-zap')) alvo.after(aviso());
    });
  }
  let pendente = false;
  new MutationObserver(() => {
    if (pendente) return;
    pendente = true;
    queueMicrotask(() => { pendente = false; marcar(); });
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
  marcar();
})();
