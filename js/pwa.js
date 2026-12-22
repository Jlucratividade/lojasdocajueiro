/* PWA: registra o service worker e controla o "Instalar app".
   Dois pontos de entrada, os dois só aparecem quando a instalação é possível:
     [data-instalar-faixa]  faixa à vista, com "×" (some por 7 dias se o visitante fechar)
     [data-instalar]        item de menu / botão avulso
   Três situações:
     nativo  o navegador ofereceu a instalação (Android, Chrome e Edge)  → botão "Instalar"
     iPhone  não há aviso automático                                      → botão "Como instalar"
     manual  o aviso não veio em ~3 s (app já instalado neste aparelho, Safari do Mac, etc.)
             → a faixa mostra o caminho certo no navegador. Firefox do computador não instala sites: sem faixa.
   App já instalado neste aparelho (mesmo com o site aberto numa aba comum): o Chrome/Edge informam por
   getInstalledRelatedApps (precisa de "related_applications" no manifest). Aí nenhum convite aparece.
   Ícone de instalar no cabeçalho [data-instalar-icone]: enquanto o convite está de pé, ele toma o lugar do
   elemento [data-whats] (o ícone do WhatsApp). O convite (ícone + faixa) termina de 3 jeitos, e nos 3 o
   WhatsApp volta ao seu lugar:
     • o visitante instala ou recusa (inclui o × da faixa)  → não convida de novo por 7 dias
     • o visitante ignora                                    → o convite se apaga sozinho depois de 20 s
       (contados desde que ele apareceu; vale para a sessão toda, não recomeça ao trocar de página;
        no próximo acesso o convite volta, também por 20 s)
   O item de menu [data-instalar] ("Instalar app") não some: serve a quem quiser instalar depois.
   Depois de montar a tela, chame PWA.atualizar() para a faixa aparecer. */
(function () {
  const seguro = location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if ('serviceWorker' in navigator && seguro)
    navigator.serviceWorker.register('sw.js').catch(() => {});

  const ua = navigator.userAgent;
  const noApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone;   // aberto dentro do app
  let instalado = noApp;                       // também vira true se o app está instalado e o site foi aberto numa aba comum
  const ios = /iphone|ipad|ipod/i.test(ua) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);   // iPad novo se apresenta como Mac
  const CHAVE = 'cajueiro-faixa-instalar', DIAS = 7, ESPERA = window.PWA_ESPERA_MS || 3000;
  let convite = window.__convitePWA || null;   // Android / computador (Chrome, Edge); parceiro.html guarda o evento cedo
  let manual = '';                             // texto do caminho manual, quando o aviso nativo não veio

  /* convite temporário: some se o visitante responder (7 dias) ou se ignorar por 20 s (sessão) */
  const ler = (k, sessao) => { try { return (sessao ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } };
  const gravar = (k, v, sessao) => { try { (sessao ? sessionStorage : localStorage).setItem(k, v); } catch (e) {} };
  const DURACAO = window.PWA_CONVITE_MS || 20000, K_INI = 'cajueiro-convite-inicio', K_EXP = 'cajueiro-convite-expirou';
  let expirou = ler(K_EXP, true) === '1', relogio = null;
  const respondido = () => { const t = +ler(CHAVE); return !!t && Date.now() - t < DIAS * 864e5; };
  const responder = () => {                    // aceitou, recusou ou fechou: o WhatsApp volta
    gravar(CHAVE, String(Date.now()));
    clearTimeout(relogio);
    atualizar();
  };
  const iniciarRelogio = () => {               // 20 s desde que o convite apareceu pela 1ª vez nesta sessão
    if (relogio || expirou) return;
    const ini = +ler(K_INI, true) || Date.now(); gravar(K_INI, String(ini), true);
    relogio = setTimeout(() => { expirou = true; gravar(K_EXP, '1', true); atualizar(); }, Math.max(0, DURACAO - (Date.now() - ini)));
  };

  const TXT_IOS = 'No iPhone: Compartilhar › Adicionar à Tela de Início.';
  function caminhoManual() {
    const movel = /android|mobile/i.test(ua);
    if (/firefox/i.test(ua) && !movel) return '';                                   // Firefox do PC não instala sites
    if (/edg\//i.test(ua) || /chrome|chromium|crios/i.test(ua))
      return movel ? 'Toque em ⋮ e escolha Instalar app (ou Adicionar à tela inicial).'
                   : 'Clique no ícone de instalar, no fim da barra de endereço, ou procure “Instalar” no menu do navegador.';
    if (/safari/i.test(ua) && /Macintosh/.test(ua)) return 'No Safari: Arquivo › Adicionar ao Dock.';
    return movel ? 'Abra o menu do navegador e escolha Instalar app ou Adicionar à tela inicial.' : '';
  }

  const estilo = document.createElement('style');
  estilo.textContent = `
.pwa-faixa{display:flex;align-items:center;gap:10px;margin:10px 12px 0;padding:10px 6px 10px 10px;background:var(--verde-claro,#e4f5ea);border:1px solid rgba(15,95,77,.2);border-radius:14px;color:var(--verde-esc,#0b4a3c);font:500 13px/1.3 Inter,system-ui,sans-serif}
.pwa-ic{flex:none;width:38px;height:38px;border-radius:11px;background:var(--verde,#0f5f4d);color:#fff;display:grid;place-items:center}
.pwa-tx{flex:1;min-width:0}.pwa-tx b{display:block;font-size:14px}.pwa-tx small{display:block;opacity:.85}
.pwa-bt{flex:none;min-height:40px;padding:0 16px;border:0;border-radius:999px;background:var(--verde,#0f5f4d);color:#fff;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}
.pwa-x{flex:none;width:36px;height:40px;border:0;background:none;color:inherit;font-size:22px;line-height:1;cursor:pointer;opacity:.7}
.pwa-bt:focus-visible,.pwa-x:focus-visible{outline:3px solid #2ee66b;outline-offset:2px}
[data-instalar][hidden],[data-instalar-faixa][hidden],[data-instalar-icone][hidden]{display:none!important}
.pwa-oculto{display:none!important}`;   /* sem isto, ".menu a{display:block}" ignora o hidden */
  document.head.appendChild(estilo);

  const ICONE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>';
  const faixaHtml = modo => `
    <div class="pwa-faixa" role="region" aria-label="Instalar o app">
      <span class="pwa-ic">${ICONE}</span>
      <span class="pwa-tx"><b>Instale o app da Galeria</b><small>${modo === 'n' ? 'Abre mais rápido e funciona sem internet.' : modo === 'i' ? TXT_IOS : manual}</small></span>
      ${modo === 'm' ? '' : `<button type="button" class="pwa-bt" data-instalar>${modo === 'n' ? 'Instalar' : 'Como instalar'}</button>`}
      <button type="button" class="pwa-x" data-fechar-faixa aria-label="Fechar aviso">×</button>
    </div>`;


  const atualizar = () => {
    const modo = convite ? 'n' : ios ? 'i' : manual ? 'm' : '';
    const pode = !instalado && !!modo;
    const convidando = pode && !expirou && !respondido();
    if (convidando) iniciarRelogio();
    const trocar = convidando && (modo === 'n' || modo === 'i');   // no caminho "manual" só há texto: o WhatsApp fica
    document.querySelectorAll('[data-instalar-icone]').forEach(el => el.hidden = !trocar);
    document.querySelectorAll('[data-whats]').forEach(el => el.classList.toggle('pwa-oculto', trocar));
    document.querySelectorAll('[data-instalar]').forEach(el => el.hidden = !pode);
    document.querySelectorAll('[data-instalar-faixa]').forEach(f => {
      if (pode && f.dataset.modo !== modo) { f.innerHTML = faixaHtml(modo); f.dataset.modo = modo; }
      f.hidden = !convidando;
    });
  };

  addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; window.__convitePWA = e; if (!noApp) instalado = false; atualizar(); });   // se o navegador oferece instalar, não está instalado
  addEventListener('appinstalled', () => { convite = null; manual = ''; window.__convitePWA = null; instalado = true; responder(); });
  document.addEventListener('click', async e => {
    if (e.target.closest('[data-fechar-faixa]')) {
      return responder();
    }
    if (!e.target.closest('[data-instalar], [data-instalar-icone]')) return;
    e.preventDefault();
    if (convite) { convite.prompt(); await convite.userChoice; convite = null; window.__convitePWA = null; responder(); }
    else { alert(ios ? 'Para instalar: toque em Compartilhar no Safari e escolha "Adicionar à Tela de Início".' : manual); responder(); }
  });

  /* o aviso nativo não veio: mostra o caminho manual (só em endereço seguro e com navegador que instala) */
  setTimeout(() => { if (!convite && !ios && seguro) { manual = caminhoManual(); atualizar(); } }, ESPERA);

  /* app já instalado (Chrome/Edge): não mostra convite nenhum */
  if (!noApp && navigator.getInstalledRelatedApps)
    navigator.getInstalledRelatedApps().then(apps => { if (apps.length && !convite) { instalado = true; atualizar(); } }).catch(() => {});

  window.PWA = { atualizar };
  atualizar();                                  // faixas que já estão na página
})();
