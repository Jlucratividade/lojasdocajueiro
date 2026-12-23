/* Apresentação do primeiro uso (HOME). Aparece uma vez por aparelho e pode ser revista no menu "Como usar".
   Para mudar os textos, edite TELAS. Para mostrar de novo a todos, troque o número em CHAVE.
   Os botões "Instalar" e "Ativar avisos" são os mesmos do app (js/pwa.js e js/avisos.js). */
(function () {
  const CHAVE = 'cajueiro-apresentacao-v1';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const TELAS = [
    { e: '🌳', t: 'Bem-vindo à Galeria do Cajueiro', p: ['As lojas e os serviços de Pirangi num só lugar.', 'Em poucos passos você aprende a aproveitar melhor.'] },
    { e: '🔎', t: 'Ache o que precisa', p: ['Pesquise pelo nome da loja, por um produto ou por uma categoria.', 'Toque na loja para abrir a ficha dela.'] },
    { e: '👆', t: 'Use os ícones da ficha', p: ['Ícone aceso: toque para ver endereço, horários, produtos e mais.', 'Ícone apagado ou com cadeado: não está disponível naquela loja.'] },
    { e: '📲', t: 'Instale o app', p: ['Ele fica na tela do seu celular, sempre à disposição, com um toque.'],
      extra: `<button type="button" class="apr-acao" data-instalar hidden>Instalar o app</button>
        <p class="apr-dica apr-sem-inst">${ios ? 'No iPhone: toque em Compartilhar e depois em “Adicionar à Tela de Início”.' : 'No menu do navegador, escolha “Instalar app” ou “Adicionar à tela inicial”. Se já instalou, está tudo certo.'}</p>` },
    { e: '🔔', t: 'Ative os avisos', p: ['Não perca as promoções instantâneas: o aviso chega na hora no seu aparelho.', 'Você pode desativar quando quiser, no menu.'],
      extra: `<button type="button" class="apr-acao" data-avisos hidden>Ativar avisos</button>
        <p class="apr-dica apr-sem-aviso">${ios ? 'No iPhone, instale o app primeiro. Depois, abra por ele e toque em ⋮ › Ativar avisos.' : 'Se o botão não aparecer, este navegador não permite avisos.'}</p>` }
  ];

  const estilo = document.createElement('style');
  estilo.textContent = `
.apr{position:fixed;inset:0;z-index:200;background:var(--verde,#0f5f4d);display:flex;justify-content:center;overflow:auto;padding:12px}
.apr-cx{margin:auto;width:100%;max-width:400px;background:#fff;color:#1c2421;border-radius:22px;padding:14px 22px 22px;text-align:center}
.apr-pular{display:block;margin-left:auto;border:0;background:none;color:#66716c;font:inherit;font-size:14px;padding:6px 0;cursor:pointer}
.apr-e{font-size:52px;line-height:1.2}
.apr h2{margin:10px 0 8px;font-size:21px;line-height:1.25;color:#0b4a3c}
.apr p{margin:8px 0;font-size:15.5px;line-height:1.45}
.apr .apr-dica{font-size:13px;color:#66716c}
.apr button.apr-acao,.apr button.apr-ok{display:block;width:100%;margin-top:12px;min-height:48px;border-radius:14px;font:600 15px Inter,system-ui,sans-serif;cursor:pointer}
.apr button.apr-acao{border:2px solid var(--verde,#0f5f4d);background:#fff;color:var(--verde,#0f5f4d)}
.apr button.apr-ok{border:0;background:var(--verde,#0f5f4d);color:#fff}
.apr button[hidden]{display:none!important}
.apr-acao:not([hidden]) ~ .apr-dica{display:none}
.apr-pts{display:flex;justify-content:center;gap:7px;margin-top:16px}
.apr-pts i{width:8px;height:8px;border-radius:50%;background:#cdd5d1}.apr-pts i.on{background:var(--verde,#0f5f4d)}
.apr-volta{border:0;background:none;color:#66716c;font:inherit;font-size:14px;padding:12px 0 0;cursor:pointer}
html.apr-aberta{overflow:hidden}`;
  document.head.appendChild(estilo);

  let caixa = null, n = 0;
  function fechar() {
    try { localStorage.setItem(CHAVE, '1'); } catch (e) {}
    if (caixa) caixa.remove();
    caixa = null;
    document.documentElement.classList.remove('apr-aberta');
  }
  function mostrar() {
    const t = TELAS[n], ultima = n === TELAS.length - 1;
    caixa.innerHTML = `<div class="apr-cx">
      <button type="button" class="apr-pular">Pular</button>
      <div class="apr-e" aria-hidden="true">${t.e}</div>
      <h2 id="aprT">${t.t}</h2>
      ${t.p.map(x => `<p>${x}</p>`).join('')}
      <div>${t.extra || ''}</div>
      <div class="apr-pts" aria-label="Passo ${n + 1} de ${TELAS.length}">${TELAS.map((_, i) => `<i${i === n ? ' class="on"' : ''}></i>`).join('')}</div>
      <button type="button" class="apr-ok">${ultima ? 'Começar' : 'Continuar'}</button>
      ${n ? '<button type="button" class="apr-volta">Voltar</button>' : ''}
    </div>`;
    if (window.PWA) PWA.atualizar();
    if (window.AVISOS) AVISOS.atualizar();
    caixa.querySelector('.apr-ok').focus({ preventScroll: true });
  }
  function abrir() {
    if (caixa) return;
    n = 0;
    caixa = document.createElement('div');
    caixa.className = 'apr';
    caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-modal', 'true'); caixa.setAttribute('aria-labelledby', 'aprT');
    caixa.addEventListener('click', e => {
      if (e.target.closest('.apr-pular')) fechar();
      else if (e.target.closest('.apr-ok')) { if (++n < TELAS.length) mostrar(); else fechar(); }
      else if (e.target.closest('.apr-volta')) { n--; mostrar(); }
    });
    document.body.appendChild(caixa);
    document.documentElement.classList.add('apr-aberta');
    mostrar();
  }

  window.APRESENTACAO = { abrir };
  let vista = false;
  try { vista = localStorage.getItem(CHAVE) === '1'; } catch (e) {}
  if (!vista) abrir();
})();
