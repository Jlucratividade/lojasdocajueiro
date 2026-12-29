/* =====================================================================
   RÁDIO NO TOPO DA HOME (temporário)
   PARA RETIRAR: apague em index.html a linha
       <script src="js/radio-topo.js"></script>
   e depois apague este arquivo. Nada mais no site depende dele.
   ===================================================================== */
(() => {
  const URL_RADIO = 'https://stream.zeno.fm/r5q9ue2nvf9uv';
  const busca = document.getElementById('bBusca');
  if (!busca) return;

  const css = document.createElement('style');
  css.textContent = `
    /* aperta um pouco o topo para o botão extra caber no celular */
    .top{gap:4px}
    .top .logo{margin-right:4px}
    .top .ib-top{flex:none;width:34px}
    @media (max-width:420px){.top strong{font-size:15px;white-space:normal}}

    .top .radio-topo{height:34px;background:#ffd95a;color:#2b2300;animation:radio-pisca 1.2s ease-in-out infinite}
    .top .radio-topo:hover,.top .radio-topo:active{background:#ffe58a}
    .radio-topo svg{width:18px;height:18px}
    .radio-topo.tocando{animation:none;background:#fff;color:#0f5f4d}
    .radio-topo.carregando{animation-duration:.6s}
    @keyframes radio-pisca{0%,100%{box-shadow:0 0 0 0 rgba(255,217,90,.9);transform:scale(1)}50%{box-shadow:0 0 0 6px rgba(255,217,90,0);transform:scale(1.1)}}
    @media (prefers-reduced-motion:reduce){.top .radio-topo{animation:none}}
  `;
  document.head.appendChild(css);

  const PLAY  = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="7 4 21 12 7 20"/></svg>';
  const PAUSA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ib-top radio-topo';
  busca.before(btn);

  const audio = new Audio();
  audio.preload = 'none';
  let ligada = false;

  function mostrar(estado) {   // 'parado' | 'carregando' | 'tocando'
    btn.classList.toggle('carregando', estado === 'carregando');
    btn.classList.toggle('tocando', estado === 'tocando');
    btn.innerHTML = estado === 'parado' ? PLAY : PAUSA;
    const rotulo = estado === 'parado' ? 'Ouvir a rádio' : 'Parar a rádio';
    btn.setAttribute('aria-label', rotulo);
    btn.title = rotulo;
  }

  function avisar(texto) {     // usa o mesmo aviso flutuante (#toast) da home
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = texto;
    t.classList.add('on');
    setTimeout(() => t.classList.remove('on'), 3000);
  }

  // ao vivo: parar solta o endereço, para voltar no "agora" e não gastar dados
  function parar() {
    ligada = false;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    mostrar('parado');
  }

  function falhou() {
    if (!ligada) return;
    parar();
    avisar('Não foi possível tocar a rádio. Tente de novo.');
  }

  btn.addEventListener('click', () => {
    if (ligada) return parar();
    ligada = true;
    mostrar('carregando');
    audio.src = URL_RADIO;
    audio.play().catch(falhou);
  });

  audio.addEventListener('playing', () => ligada && mostrar('tocando'));
  audio.addEventListener('waiting', () => ligada && mostrar('carregando'));
  audio.addEventListener('error', falhou);
  audio.addEventListener('ended', falhou);
  audio.addEventListener('pause', () => ligada && parar());   // pausado pelo fone ou pela tela bloqueada

  mostrar('parado');
})();
