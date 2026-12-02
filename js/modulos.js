/* Módulos de recursos de cada loja. Cada módulo só é montado se a loja o declarar em "recursos".
   Para criar um recurso novo: adicione uma função aqui e registre em MODULOS no final do arquivo. */

/* =========================== RÁDIO =========================== */
function moduloRadio(loja, el) {
  const cfg = loja.recursos.radio || {};
  const nomeRadio = cfg.nome || `Rádio ${loja.nome}`;
  el.className = 'bg-marrom text-papel rounded-3xl p-5 sm:p-7 sombra-quente relative overflow-hidden';
  el.setAttribute('aria-label', 'Player da WebRádio');
  el.innerHTML = `
    <div class="absolute -right-8 -bottom-8 w-40 h-40 rounded-full bg-mostarda/10 pointer-events-none"></div>
    <div class="flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
      <div class="flex items-center gap-4 sm:gap-5 w-full md:w-auto">
        <button id="radio-play" type="button" aria-label="Tocar ou pausar a rádio"
          class="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-mostarda hover:bg-amber-500 text-marrom flex items-center justify-center shadow-lg transition-transform active:scale-95 shrink-0">
          <svg id="radio-ico-play" class="w-8 h-8 sm:w-10 sm:h-10 ml-1 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
          <svg id="radio-ico-pause" class="w-8 h-8 sm:w-10 sm:h-10 hidden fill-current" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
        </button>
        <div class="flex-grow">
          <div class="flex items-center gap-2.5 mb-1">
            <span id="radio-badge" class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-papel/15 text-papel/80">
              <span class="w-2 h-2 rounded-full bg-mostarda"></span><span id="radio-badge-txt">Rádio Online</span>
            </span>
            <div id="radio-eq" class="flex items-end gap-1 h-6 px-1" aria-hidden="true">
              <div class="barra-eq"></div><div class="barra-eq"></div><div class="barra-eq"></div><div class="barra-eq"></div><div class="barra-eq"></div>
            </div>
          </div>
          <h2 class="font-serifa text-xl sm:text-2xl font-semibold">${Util.esc(nomeRadio)}</h2>
          <p id="radio-status" class="text-xs sm:text-sm text-papel/80 mt-0.5" aria-live="polite">
            ${Util.esc(cfg.descricao || 'Clique no play para ouvir nossa programação enquanto conhece a loja.')}
          </p>
        </div>
      </div>
      <div class="flex items-center justify-center md:justify-end w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-papel/15">
        <div class="flex items-center gap-2.5 bg-black/20 px-4 py-2.5 rounded-2xl">
          <button id="radio-mute" type="button" aria-label="Silenciar" class="text-papel/90 hover:text-mostarda transition-colors">
            <svg class="w-5 h-5 fill-current" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
          </button>
          <input id="radio-vol" type="range" min="0" max="1" step="0.05" value="0.85" aria-label="Volume da rádio" class="w-28 sm:w-32">
        </div>
      </div>
    </div>
    <audio id="radio-audio" preload="none"></audio>`;

  const $ = id => el.querySelector('#' + id);
  const audio = $('radio-audio'), vol = $('radio-vol');
  let tocando = false;

  function visual(ativo, msg) {
    tocando = ativo;
    $('radio-ico-play').classList.toggle('hidden', ativo);
    $('radio-ico-pause').classList.toggle('hidden', !ativo);
    $('radio-eq').classList.toggle('tocando', ativo);
    const badge = $('radio-badge');
    badge.classList.toggle('bg-terracota', ativo);
    badge.classList.toggle('text-white', ativo);
    badge.classList.toggle('bg-papel/15', !ativo);
    $('radio-badge-txt').textContent = ativo ? 'Ao vivo' : 'Rádio Online';
    if (msg) $('radio-status').textContent = msg;
  }

  $('radio-play').addEventListener('click', () => {
    if (tocando) {
      audio.pause(); audio.removeAttribute('src'); audio.load();
      visual(false, 'Transmissão pausada. Clique no play para voltar a ouvir.');
      return;
    }
    $('radio-status').textContent = 'Conectando à rádio...';
    audio.src = cfg.streamUrl;
    audio.volume = Number(vol.value);
    audio.play().then(() => visual(true, `Ouvindo ${nomeRadio} ao vivo!`))
      .catch(() => visual(false, 'Não foi possível conectar agora. Tente novamente em instantes.'));
  });
  audio.addEventListener('error', () => { if (audio.getAttribute('src')) visual(false, 'A rádio está indisponível no momento.'); });
  vol.addEventListener('input', () => { audio.volume = Number(vol.value); });
  $('radio-mute').addEventListener('click', () => {
    if (Number(vol.value) > 0) { vol.dataset.prev = vol.value; vol.value = 0; }
    else vol.value = vol.dataset.prev || 0.85;
    vol.dispatchEvent(new Event('input'));
  });
}

/* =========================== VITRINE =========================== */
async function moduloVitrine(loja, el) {
  const cfg = loja.recursos.vitrine || {};
  // Produtos vêm de loja.produtos (os que têm imagem); "produtos" dentro de recursos.vitrine ainda é aceito
  let produtos = (Array.isArray(cfg.produtos) ? cfg.produtos : (loja.produtos || [])).filter(p => p.imagem || p.icone);
  if (cfg.produtosUrl) {
    try {
      const dados = await Util.json(cfg.produtosUrl);
      if (Array.isArray(dados) && dados.length) produtos = dados;
    } catch (_) { /* mantém a lista embutida */ }
  }
  if (!produtos.length) { el.remove(); return; }

  el.setAttribute('aria-label', 'Vitrine de produtos');
  el.className = 'space-y-4';
  el.id = 'vitrine';
  el.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
      <div>
        <span class="text-xs font-bold uppercase tracking-widest text-salvia">${Util.esc(cfg.sobretitulo || 'Peças exclusivas')}</span>
        <h2 class="font-serifa text-2xl sm:text-3xl font-bold text-marrom">${Util.esc(cfg.titulo || 'Nossa Vitrine')}</h2>
      </div>
      <p class="text-xs sm:text-sm text-marromClaro">Clique em qualquer peça para pedir direto pelo WhatsApp</p>
    </div>
    <div id="carrossel" class="relative bg-papelEscuro/60 rounded-3xl p-4 sm:p-8 borda-artesanal sombra-quente">
      <div id="slide" class="min-h-[340px] sm:min-h-[300px] flex items-center justify-center"></div>
      <button id="ant" type="button" aria-label="Produto anterior" class="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-papel hover:bg-white text-marrom border border-marrom/20 shadow-md flex items-center justify-center active:scale-90 z-20">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg></button>
      <button id="prox" type="button" aria-label="Próximo produto" class="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-papel hover:bg-white text-marrom border border-marrom/20 shadow-md flex items-center justify-center active:scale-90 z-20">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg></button>
      <div class="mt-6 flex flex-col items-center gap-2">
        <div id="dots" class="flex items-center justify-center gap-2.5"></div>
        <span id="contador" class="text-xs text-marromClaro font-medium"></span>
      </div>
    </div>`;

  const $ = id => el.querySelector('#' + id);
  let i = 0, pausado = false, timer = null;
  const intervalo = cfg.intervaloMs || 5000;
  const tituloLoja = loja.nome;

  function msgProduto(p) {
    const preco = (p.preco !== undefined && p.preco !== null && p.preco !== '') ? ` (${Util.brl(p.preco)})` : '';
    return `Olá! Vi o produto *${p.nome}*${preco} na página da ${tituloLoja} na Galeria do Maior Cajueiro do Mundo. Poderia me passar mais detalhes?`;
  }

  function desenhar() {
    const p = produtos[i];
    const img = p.imagem ? Util.otimizar(p.imagem, 700) : Util.ilustracao(p.icone || 'loja');
    const fallback = p.imagem || Util.ilustracao(p.icone || 'loja');
    const temPreco = p.preco !== undefined && p.preco !== null && p.preco !== '';
    $('slide').innerHTML = `
      <a href="${Util.esc(Util.linkWhatsApp(loja.whatsapp, msgProduto(p)))}" target="_blank" rel="noopener noreferrer"
         class="slide-item group w-full max-w-3xl mx-auto flex flex-col md:flex-row items-center gap-6 sm:gap-8 px-6 sm:px-10 py-2 text-left">
        <div class="w-48 h-48 sm:w-60 sm:h-60 rounded-3xl overflow-hidden bg-papel border-2 border-marrom/15 shadow-md shrink-0 relative">
          <img src="${Util.esc(img)}" alt="${Util.esc(p.nome)}" loading="lazy"
               onerror="this.onerror=null;this.src='${fallback.replace(/'/g, '%27')}';"
               class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
          ${p.categoria ? `<span class="absolute top-3 left-3 bg-marrom/85 text-papel text-[11px] font-bold px-2.5 py-1 rounded-full">${Util.esc(p.categoria)}</span>` : ''}
        </div>
        <div class="flex-1 text-center md:text-left space-y-3">
          <h3 class="font-serifa text-2xl sm:text-3xl font-bold text-marrom group-hover:text-terracota transition-colors leading-tight">${Util.esc(p.nome)}</h3>
          <p class="text-sm sm:text-base text-marromClaro leading-relaxed">${Util.esc(p.descricao || 'Peça feita com todo carinho.')}</p>
          <div class="pt-1 flex flex-col sm:flex-row items-center justify-center md:justify-start gap-4">
            ${temPreco ? `<div class="bg-papel px-4 py-2 rounded-2xl border border-marrom/15">
              <span class="block text-[11px] uppercase tracking-wider text-marromClaro font-bold">Valor</span>
              <span class="text-2xl font-extrabold text-marrom">${Util.brl(p.preco)}</span></div>` : ''}
            <span class="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-salvia group-hover:bg-salviaEscuro text-papel font-bold text-sm sm:text-base shadow-md transition-all group-hover:-translate-y-0.5">
              ${Util.icones.whatsapp.replace('w-4 h-4', 'w-5 h-5')} Pedir no WhatsApp
            </span>
          </div>
        </div>
      </a>`;
    [...$('dots').children].forEach((d, k) => {
      d.className = 'h-2.5 rounded-full transition-all duration-300 ' + (k === i ? 'bg-marrom w-8' : 'bg-marrom/25 hover:bg-marrom/50 w-2.5');
    });
    $('contador').textContent = `Peça ${i + 1} de ${produtos.length}`;
  }

  produtos.forEach((_, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Ir para o produto ${k + 1}`);
    b.addEventListener('click', () => { i = k; desenhar(); reiniciar(); });
    $('dots').appendChild(b);
  });

  const ir = d => { i = (i + d + produtos.length) % produtos.length; desenhar(); reiniciar(); };
  $('prox').addEventListener('click', () => ir(1));
  $('ant').addEventListener('click', () => ir(-1));
  const caixa = $('carrossel');
  caixa.addEventListener('mouseenter', () => pausado = true);
  caixa.addEventListener('mouseleave', () => pausado = false);
  caixa.addEventListener('focusin', () => pausado = true);
  caixa.addEventListener('focusout', () => pausado = false);

  // Deslizar no celular
  let x0 = null;
  caixa.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  caixa.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) ir(dx < 0 ? 1 : -1);
    x0 = null;
  });

  function reiniciar() {
    clearInterval(timer);
    if (produtos.length > 1) timer = setInterval(() => { if (!pausado && !document.hidden) { i = (i + 1) % produtos.length; desenhar(); } }, intervalo);
  }
  desenhar(); reiniciar();
}

/* =========================== FOTOS (galeria da loja) =========================== */
function moduloFotos(loja, el) {
  const fotos = loja.recursos.fotos || [];
  if (!Array.isArray(fotos) || !fotos.length) { el.remove(); return; }
  el.className = 'space-y-4';
  el.innerHTML = `
    <h2 class="font-serifa text-2xl font-bold text-marrom px-1">Conheça o espaço</h2>
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
      ${fotos.map((f, k) => {
        const src = typeof f === 'string' ? f : f.url;
        const leg = typeof f === 'string' ? '' : (f.legenda || '');
        return `<button type="button" data-k="${k}" class="foto relative overflow-hidden rounded-2xl border border-marrom/15 bg-papelEscuro aspect-square group">
          <img src="${Util.esc(Util.otimizar(src, 600))}" alt="${Util.esc(leg || loja.nome)}" loading="lazy" onerror="if(this.dataset.o!=='1'){this.dataset.o='1';this.src=this.dataset.src}" data-src="${Util.esc(src)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
          ${leg ? `<span class="absolute bottom-0 inset-x-0 bg-marrom/75 text-papel text-xs px-2 py-1 text-left">${Util.esc(leg)}</span>` : ''}
        </button>`;
      }).join('')}
    </div>`;

  el.addEventListener('click', e => {
    const b = e.target.closest('.foto'); if (!b) return;
    const f = fotos[Number(b.dataset.k)];
    const src = typeof f === 'string' ? f : f.url;
    const caixa = document.createElement('div');
    caixa.className = 'fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4';
    caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-modal', 'true');
    caixa.innerHTML = `<img src="${Util.esc(Util.otimizar(src, 1600))}" alt="" onerror="if(this.dataset.o!=='1'){this.dataset.o='1';this.src=this.dataset.src}" data-src="${Util.esc(src)}" class="max-h-full max-w-full rounded-2xl shadow-2xl">
      <button type="button" aria-label="Fechar" class="absolute top-4 right-4 w-11 h-11 rounded-full bg-papel text-marrom text-xl font-bold">✕</button>`;
    const fechar = () => { caixa.remove(); document.removeEventListener('keydown', esc); };
    const esc = ev => { if (ev.key === 'Escape') fechar(); };
    caixa.addEventListener('click', fechar);
    document.addEventListener('keydown', esc);
    document.body.appendChild(caixa);
    caixa.querySelector('button').focus();
  });
}

/* =========================== INFORMAÇÕES (horário, endereço, contatos) =========================== */
function moduloInfo(loja, el) {
  const h = loja.horario;
  const st = Util.statusLoja(h);
  el.className = 'grid grid-cols-1 md:grid-cols-2 gap-5';
  const hoje = Util.DIAS[Util.agoraRN().dia];

  const blocoHorario = h ? `
    <div class="bg-papelEscuro/70 rounded-3xl p-5 borda-artesanal sombra-quente">
      <h2 class="font-serifa text-xl font-bold text-marrom mb-1">Horário de funcionamento</h2>
      ${st ? `<p class="text-sm font-bold mb-3 ${st.aberto ? 'text-salviaEscuro' : 'text-terracota'}">${Util.esc(st.texto)}</p>` : ''}
      <ul class="text-sm space-y-1">
        ${Util.DIAS.slice(1).concat('dom').map(d => `
          <li class="flex justify-between gap-3 px-2 py-1 rounded-lg ${d === hoje ? 'bg-mostarda/25 font-bold' : ''}">
            <span>${Util.NOMES_DIAS[d]}</span>
            <span>${Util.esc(h[d] ? h[d].replace(/,/g, ' • ').replace(/-/g, '–') : 'Fechado')}</span>
          </li>`).join('')}
      </ul>
    </div>` : '';

  const blocoLocal = `
    <div class="bg-papelEscuro/70 rounded-3xl p-5 borda-artesanal sombra-quente space-y-3">
      <h2 class="font-serifa text-xl font-bold text-marrom">Como chegar</h2>
      ${loja.referencia ? `<p class="text-sm leading-relaxed"><strong>Referência:</strong> ${Util.esc(loja.referencia)}</p>` : ''}
      ${loja.endereco ? `<p class="text-sm leading-relaxed">${Util.esc(loja.endereco)}</p>` : ''}
      <div class="flex flex-wrap gap-2 pt-1">
        <a href="${Util.esc(Util.linkMapa(loja))}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-marrom hover:bg-marromClaro text-papel text-sm font-semibold transition-colors">${Util.icones.pin} Abrir no mapa</a>
        ${loja.whatsapp ? `<a href="${Util.esc(Util.linkWhatsApp(loja.whatsapp))}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-salvia hover:bg-salviaEscuro text-papel text-sm font-semibold transition-colors">${Util.icones.whatsapp} Chamar no WhatsApp</a>` : ''}
      </div>
    </div>`;
  el.innerHTML = blocoHorario + blocoLocal;
  if (!h) el.className = 'grid grid-cols-1 gap-5';
}

/* =========================== BOT DE ATENDIMENTO (lógica simples, 100% JS) ===========================
   Configuração no JSON da loja (recursos.bot):
   {
     "nome": "Assistente", "saudacao": "Olá!...",
     "opcoes": [
       { "rotulo": "Ver produtos", "palavras": ["produto","preco"], "tipo": "vitrine" },
       { "rotulo": "Horário", "palavras": ["horario","aberto"], "tipo": "horario" },
       { "rotulo": "Como chegar", "palavras": ["onde","endereco"], "tipo": "local" },
       { "rotulo": "Falar com a loja", "palavras": ["atendente"], "tipo": "whatsapp" },
       { "rotulo": "Entregam?", "palavras": ["entrega"], "tipo": "texto", "resposta": "Sim! ..." }
     ],
     "respostaPadrao": "Não entendi..."
   }
*/
function moduloBot(loja, _el) {
  const cfg = loja.recursos.bot || {};
  const nomeBot = cfg.nome || `Assistente ${loja.nome}`;
  const opcoes = (cfg.opcoes && cfg.opcoes.length) ? cfg.opcoes : [
    { rotulo: 'Horário', palavras: ['horario', 'aberto', 'abre', 'fecha', 'funcionamento'], tipo: 'horario' },
    { rotulo: 'Como chegar', palavras: ['onde', 'endereco', 'local', 'chegar', 'fica'], tipo: 'local' },
    { rotulo: 'Falar com a loja', palavras: ['atendente', 'humano', 'whatsapp', 'falar'], tipo: 'whatsapp' }
  ];

  const raiz = document.createElement('div');
  raiz.className = 'fixed bottom-4 right-4 z-40';
  raiz.innerHTML = `
    <div id="bot-painel" class="bot-painel hidden mb-3 w-[calc(100vw-2rem)] max-w-sm bg-papel rounded-3xl border border-marrom/20 shadow-2xl overflow-hidden flex flex-col" style="height:min(30rem,70vh)" role="dialog" aria-label="${Util.esc(nomeBot)}">
      <div class="bg-marrom text-papel px-4 py-3 flex items-center justify-between">
        <div><p class="font-serifa font-semibold leading-tight">${Util.esc(nomeBot)}</p><p class="text-[11px] text-papel/70">Atendimento automático</p></div>
        <button id="bot-fechar" type="button" aria-label="Fechar chat" class="w-8 h-8 rounded-full hover:bg-white/10">✕</button>
      </div>
      <div id="bot-msgs" class="flex-1 overflow-y-auto p-3 space-y-2" aria-live="polite"></div>
      <div id="bot-chips" class="px-3 pb-2 flex flex-wrap gap-1.5"></div>
      <form id="bot-form" class="p-3 pt-1 flex gap-2 border-t border-marrom/10">
        <input id="bot-input" type="text" autocomplete="off" placeholder="Digite sua dúvida..." maxlength="120"
          class="flex-1 px-3 py-2 rounded-xl bg-white border border-marrom/25 text-sm focus:outline-none focus:border-salvia">
        <button class="px-4 rounded-xl bg-salvia hover:bg-salviaEscuro text-papel font-bold text-sm" type="submit">Enviar</button>
      </form>
    </div>
    <button id="bot-abrir" type="button" class="ml-auto flex items-center gap-2 px-5 py-3.5 rounded-full bg-salvia hover:bg-salviaEscuro text-papel font-bold shadow-xl transition-transform active:scale-95">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>
      <span>Conversar</span>
    </button>`;
  document.body.appendChild(raiz);

  const $ = id => raiz.querySelector('#' + id);
  const msgs = $('bot-msgs'), painel = $('bot-painel');
  let iniciado = false, ultimaPergunta = '';

  function bolha(texto, quem, html) {
    const d = document.createElement('div');
    d.className = 'bolha ' + (quem === 'eu' ? 'bolha-eu' : 'bolha-bot');
    if (html) d.innerHTML = html; else d.textContent = texto;
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
  }

  function botaoLink(rotulo, href, externo) {
    return `<a href="${Util.esc(href)}" ${externo ? 'target="_blank" rel="noopener noreferrer"' : ''} class="inline-block mt-2 px-3 py-1.5 rounded-xl bg-salvia text-papel text-xs font-bold">${Util.esc(rotulo)}</a>`;
  }

  function responder(op, pergunta) {
    const msgWpp = pergunta ? `Olá! Vim pela Galeria do Cajueiro e queria perguntar: ${pergunta}` : `Olá! Vim pela Galeria do Cajueiro e gostaria de atendimento da ${loja.nome}.`;
    switch (op.tipo) {
      case 'horario': {
        const st = Util.statusLoja(loja.horario);
        if (!st) return bolha(op.resposta || 'Ainda não temos o horário cadastrado. Fale com a loja pelo WhatsApp!', 'bot');
        const dia = Util.DIAS[Util.agoraRN().dia];
        const hoje = loja.horario[dia] ? loja.horario[dia].replace(/,/g, ' e ') : 'fechado';
        return bolha(`${st.texto}.\nHoje (${Util.NOMES_DIAS[dia]}): ${hoje}.`, 'bot');
      }
      case 'local':
        return bolha('', 'bot', `${Util.esc(loja.referencia || loja.endereco || 'Estamos ao redor do Maior Cajueiro do Mundo, em Pirangi do Norte.')}<br>${botaoLink('Abrir no mapa', Util.linkMapa(loja), true)}`);
      case 'vitrine': {
        const alvo = document.getElementById('catalogo') || document.getElementById('vitrine') || document.getElementById('lista');
        if (alvo) { alvo.scrollIntoView({ behavior: 'smooth', block: 'start' }); painel.classList.add('hidden'); return; }
        return bolha(op.resposta || 'Ainda não temos vitrine online, mas o WhatsApp está aberto para você!', 'bot');
      }
      case 'whatsapp':
        return bolha('', 'bot', `${Util.esc(op.resposta || 'Claro! Te levo para o WhatsApp da loja.')}<br>${botaoLink('Abrir WhatsApp', Util.linkWhatsApp(loja.whatsapp, msgWpp), true)}`);
      case 'instagram':
        return bolha('', 'bot', `${Util.esc(op.resposta || 'Veja nossas novidades no Instagram:')}<br>${botaoLink('@' + String(loja.instagram || '').replace(/^@/, ''), Util.linkInstagram(loja.instagram), true)}`);
      default:
        return bolha(op.resposta || '', 'bot');
    }
  }

  function entender(texto) {
    const t = Util.semAcento(texto);
    const palavras = new Set(t.split(/\s+/).filter(Boolean));
    let melhor = null, pontos = 0;
    for (const op of opcoes) {
      let p = 0;
      for (const chave of (op.palavras || [])) {
        const c = Util.semAcento(chave).trim();
        if (!c) continue;
        if (palavras.has(c)) p += 2; else if (t.includes(c)) p += 1;
      }
      if (p > pontos) { pontos = p; melhor = op; }
    }
    return melhor;
  }

  function enviar(texto) {
    texto = texto.trim(); if (!texto) return;
    ultimaPergunta = texto;
    bolha(texto, 'eu');
    const saudacao = /^(oi|ola|bom dia|boa tarde|boa noite|e ai)\b/.test(Util.semAcento(texto).trim());
    setTimeout(() => {
      const op = entender(texto);
      if (op) return responder(op, texto);
      if (saudacao) return bolha(`Olá! Como posso ajudar? Escolha uma opção abaixo ou escreva sua dúvida.`, 'bot');
      bolha('', 'bot', `${Util.esc(cfg.respostaPadrao || 'Não entendi muito bem, mas a equipe da loja pode te ajudar pessoalmente!')}<br>${loja.whatsapp ? botaoLink('Perguntar no WhatsApp', Util.linkWhatsApp(loja.whatsapp, `Olá! Vim pela Galeria do Cajueiro e queria perguntar: ${ultimaPergunta}`), true) : ''}`);
    }, 350);
  }

  function iniciar() {
    if (iniciado) return; iniciado = true;
    bolha(cfg.saudacao || `Olá! Eu sou o assistente da ${loja.nome}. Como posso ajudar?`, 'bot');
    const chips = $('bot-chips');
    opcoes.forEach(op => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip px-3 py-1.5 rounded-full bg-papelEscuro hover:bg-mostarda/40 border border-marrom/20 text-xs font-semibold';
      b.textContent = op.rotulo;
      b.addEventListener('click', () => { bolha(op.rotulo, 'eu'); setTimeout(() => responder(op, ''), 300); });
      chips.appendChild(b);
    });
  }

  $('bot-abrir').addEventListener('click', () => {
    painel.classList.toggle('hidden');
    if (!painel.classList.contains('hidden')) { iniciar(); $('bot-input').focus(); }
  });
  $('bot-fechar').addEventListener('click', () => painel.classList.add('hidden'));
  $('bot-form').addEventListener('submit', e => { e.preventDefault(); const i = $('bot-input'); enviar(i.value); i.value = ''; });
}

/* =========================== FACHADA (grátis) =========================== */
function moduloFachada(loja, el) {
  el.className = 'relative overflow-hidden rounded-3xl border-2 border-marrom/15 sombra-quente bg-papelEscuro';
  el.innerHTML = `
    <img src="${Util.esc(Util.otimizar(loja.capa, 1400))}" alt="Fachada da ${Util.esc(loja.nome)}" loading="eager"
         class="w-full h-56 sm:h-80 object-cover">
    <span class="absolute bottom-3 left-3 bg-marrom/85 text-papel text-xs font-bold px-3 py-1 rounded-full">Fachada</span>`;
  const img = el.querySelector('img');
  img.addEventListener('error', () => {
    if (img.dataset.o !== '1') { img.dataset.o = '1'; img.src = loja.capa; } else el.remove();
  });
}

/* =========================== LISTA DE PRODUTOS (grátis: nome + preço, sem imagens) =========================== */
function moduloLista(loja, el) {
  const max = Number(Galeria.config.listaGratisMaxProdutos) || 5;
  const todos = loja.produtos || [];
  const itens = todos.slice(0, max);
  el.id = 'lista';
  el.className = 'bg-papelEscuro/60 rounded-3xl p-5 sm:p-7 borda-artesanal sombra-quente';
  el.innerHTML = `
    <h2 class="font-serifa text-2xl font-bold text-marrom mb-4">Alguns de nossos produtos</h2>
    <ul class="divide-y divide-marrom/10">
      ${itens.map(p => `
        <li class="flex items-baseline justify-between gap-4 py-2.5">
          <span class="text-sm sm:text-base">${Util.esc(p.nome)}</span>
          <span class="font-bold whitespace-nowrap">${(p.preco !== undefined && p.preco !== null && p.preco !== '') ? Util.brl(p.preco) : 'Consulte'}</span>
        </li>`).join('')}
    </ul>
    ${loja.whatsapp ? `<p class="mt-4 text-sm text-marromClaro">${todos.length > itens.length ? 'Temos mais peças! ' : ''}Peça valores e novidades pelo
      <a class="font-bold underline hover:text-marrom" target="_blank" rel="noopener noreferrer" href="${Util.esc(Util.linkWhatsApp(loja.whatsapp, `Olá! Vi a lista de produtos da ${loja.nome} na Galeria do Cajueiro e gostaria de mais informações.`))}">WhatsApp</a>.</p>` : ''}`;
}

/* =========================== CATÁLOGO (pago) =========================== */
function moduloCatalogo(loja, el) {
  const cfg = loja.recursos.catalogo || {};
  const produtos = loja.produtos || [];
  const comCarrinho = Galeria.disponivel(loja, 'carrinho');
  const categorias = [...new Set(produtos.map(p => p.categoria).filter(Boolean))];
  let filtro = '', termo = '';

  el.id = 'catalogo';
  el.className = 'space-y-4';
  el.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
      <div>
        <span class="text-xs font-bold uppercase tracking-widest text-salvia">${Util.esc(cfg.sobretitulo || 'Todas as peças')}</span>
        <h2 class="font-serifa text-2xl sm:text-3xl font-bold text-marrom">${Util.esc(cfg.titulo || 'Catálogo')}</h2>
      </div>
      ${produtos.length > 6 ? `<input id="cat-busca" type="search" placeholder="Buscar produto..." aria-label="Buscar produto"
        class="w-full sm:w-64 px-4 py-2 rounded-2xl bg-papel border border-marrom/25 text-sm focus:outline-none focus:border-salvia">` : ''}
    </div>
    ${categorias.length > 1 ? `<div id="cat-chips" class="flex flex-wrap gap-2"></div>` : ''}
    <div id="cat-grade" class="grid grid-cols-2 lg:grid-cols-3 gap-4"></div>`;

  const grade = el.querySelector('#cat-grade');

  function desenhar() {
    const t = Util.semAcento(termo).trim();
    const lista = produtos.map((p, k) => [p, k]).filter(([p]) =>
      (!filtro || p.categoria === filtro) && (!t || Util.semAcento(p.nome + ' ' + (p.descricao || '')).includes(t)));
    grade.innerHTML = lista.length ? lista.map(([p, k]) => {
      const img = p.imagem ? Util.otimizar(p.imagem, 500) : (p.icone ? Util.ilustracao(p.icone) : '');
      const temPreco = p.preco !== undefined && p.preco !== null && p.preco !== '';
      const msg = `Olá! Vi o produto *${p.nome}*${temPreco ? ` (${Util.brl(p.preco)})` : ''} na página da ${loja.nome} na Galeria do Cajueiro. Poderia me passar mais detalhes?`;
      return `
        <article class="flex flex-col bg-papel rounded-3xl overflow-hidden border border-marrom/15 shadow-sm">
          ${img ? `<div class="relative aspect-square bg-papelEscuro">
            <img src="${Util.esc(img)}" alt="${Util.esc(p.nome)}" loading="lazy" data-src="${Util.esc(p.imagem || '')}"
                 onerror="if(this.dataset.src&&this.dataset.o!=='1'){this.dataset.o='1';this.src=this.dataset.src}" class="w-full h-full object-cover">
            ${p.categoria ? `<span class="absolute top-2 left-2 bg-marrom/85 text-papel text-[11px] font-bold px-2 py-0.5 rounded-full">${Util.esc(p.categoria)}</span>` : ''}
          </div>` : ''}
          <div class="p-3 sm:p-4 flex flex-col gap-2 flex-1">
            <h3 class="font-serifa font-bold text-marrom leading-tight">${Util.esc(p.nome)}</h3>
            ${p.descricao ? `<p class="text-xs sm:text-sm text-marromClaro line-clamp-3">${Util.esc(p.descricao)}</p>` : ''}
            <p class="mt-auto font-extrabold text-lg">${temPreco ? Util.brl(p.preco) : '<span class="text-sm font-semibold text-marromClaro">Consulte</span>'}</p>
            <div class="flex flex-col gap-1.5">
              ${comCarrinho ? `<button type="button" data-add="${k}" class="px-3 py-2 rounded-xl bg-marrom hover:bg-marromClaro text-papel text-sm font-bold transition-colors">Adicionar ao carrinho</button>` : ''}
              ${loja.whatsapp ? `<a href="${Util.esc(Util.linkWhatsApp(loja.whatsapp, msg))}" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl ${comCarrinho ? 'bg-papelEscuro hover:bg-mostarda/40 text-marrom' : 'bg-salvia hover:bg-salviaEscuro text-papel'} text-sm font-bold text-center transition-colors">Pedir no WhatsApp</a>` : ''}
            </div>
          </div>
        </article>`;
    }).join('') : '<p class="col-span-full text-center text-marromClaro py-8">Nenhum produto encontrado.</p>';
  }

  function chips() {
    const caixa = el.querySelector('#cat-chips'); if (!caixa) return;
    caixa.innerHTML = '';
    [['', 'Todos'], ...categorias.map(c => [c, c])].forEach(([v, r]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = r; b.setAttribute('aria-pressed', String(filtro === v));
      b.className = 'px-4 py-1.5 rounded-full border text-sm font-semibold transition-colors ' + (filtro === v ? 'bg-marrom text-papel border-marrom' : 'bg-papel border-marrom/25 hover:bg-white');
      b.addEventListener('click', () => { filtro = v; chips(); desenhar(); });
      caixa.appendChild(b);
    });
  }

  const busca = el.querySelector('#cat-busca');
  if (busca) busca.addEventListener('input', () => { termo = busca.value; desenhar(); });
  grade.addEventListener('click', e => {
    const b = e.target.closest('[data-add]'); if (!b || !window.Carrinho) return;
    window.Carrinho.adicionar(produtos[Number(b.dataset.add)]);
    const antes = b.textContent; b.textContent = 'Adicionado ✓';
    setTimeout(() => { b.textContent = antes; }, 1200);
  });
  chips(); desenhar();
}

/* =========================== CARRINHO (pago; exige catálogo) =========================== */
function moduloCarrinho(loja) {
  const chave = 'galeria_carrinho_' + loja.id;
  let itens = [];
  try { itens = JSON.parse(localStorage.getItem(chave)) || []; } catch (_) { itens = []; }
  if (!Array.isArray(itens)) itens = [];
  const salvar = () => { try { localStorage.setItem(chave, JSON.stringify(itens)); } catch (_) {} };
  const temPreco = p => p.preco !== undefined && p.preco !== null && p.preco !== '' && !isNaN(Number(p.preco));
  const ident = p => String(p.id || p.nome);

  const raiz = document.createElement('div');
  raiz.className = 'fixed bottom-4 left-4 z-40';
  raiz.innerHTML = `
    <div id="car-painel" class="hidden mb-3 w-[calc(100vw-2rem)] max-w-sm bg-papel rounded-3xl border border-marrom/20 shadow-2xl overflow-hidden flex flex-col bot-painel" style="max-height:min(32rem,75vh)" role="dialog" aria-label="Carrinho">
      <div class="bg-marrom text-papel px-4 py-3 flex items-center justify-between">
        <p class="font-serifa font-semibold">Seu pedido • ${Util.esc(loja.nome)}</p>
        <button id="car-fechar" type="button" aria-label="Fechar carrinho" class="w-8 h-8 rounded-full hover:bg-white/10">✕</button>
      </div>
      <div id="car-itens" class="flex-1 overflow-y-auto p-3 space-y-2"></div>
      <div class="p-3 border-t border-marrom/10 space-y-2">
        <textarea id="car-obs" rows="2" maxlength="300" placeholder="Observações (cor, tamanho, data, retirada...)" class="w-full px-3 py-2 rounded-xl bg-white border border-marrom/25 text-sm focus:outline-none focus:border-salvia"></textarea>
        <p id="car-total" class="font-bold text-right"></p>
        <a id="car-enviar" target="_blank" rel="noopener noreferrer" class="block text-center px-4 py-3 rounded-2xl bg-salvia hover:bg-salviaEscuro text-papel font-bold">Enviar pedido no WhatsApp</a>
        <button id="car-limpar" type="button" class="w-full text-xs text-marromClaro underline">Esvaziar carrinho</button>
      </div>
    </div>
    <button id="car-abrir" type="button" class="hidden items-center gap-2 px-5 py-3.5 rounded-full bg-marrom hover:bg-marromClaro text-papel font-bold shadow-xl transition-transform active:scale-95">
      🛒 <span id="car-qtd">0</span> <span class="hidden sm:inline">• Ver pedido</span>
    </button>`;
  document.body.appendChild(raiz);
  const $ = id => raiz.querySelector('#' + id);

  function total() {
    return itens.reduce((s, i) => s + (temPreco(i) ? Number(i.preco) * i.qtd : 0), 0);
  }
  function mensagem() {
    const linhas = itens.map(i => `${i.qtd}x ${i.nome}${temPreco(i) ? ' — ' + Util.brl(Number(i.preco) * i.qtd) : ' — a combinar'}`);
    const semPreco = itens.some(i => !temPreco(i));
    const obs = $('car-obs').value.trim();
    const soCombinar = itens.every(i => !temPreco(i));
    return `Olá! Quero fazer um pedido na ${loja.nome} (pela Galeria do Cajueiro):\n\n${linhas.join('\n')}\n\n${soCombinar ? 'Valores: a combinar' : 'Total: ' + Util.brl(total()) + (semPreco ? ' + itens a combinar' : '')}` +
      (obs ? `\n\nObservações: ${obs}` : '') + '\n\nPode confirmar a disponibilidade?';
  }
  function desenhar() {
    const n = itens.reduce((s, i) => s + i.qtd, 0);
    $('car-qtd').textContent = n;
    const abrir = $('car-abrir');
    abrir.classList.toggle('hidden', n === 0); abrir.classList.toggle('flex', n > 0);
    if (n === 0) $('car-painel').classList.add('hidden');
    $('car-itens').innerHTML = itens.map((i, k) => `
      <div class="flex items-center gap-2 bg-white rounded-xl border border-marrom/10 px-3 py-2">
        <div class="flex-1 min-w-0"><p class="text-sm font-semibold leading-tight">${Util.esc(i.nome)}</p>
          <p class="text-xs text-marromClaro">${temPreco(i) ? Util.brl(i.preco) : 'a combinar'}</p></div>
        <button type="button" data-d="${k}" aria-label="Diminuir" class="w-7 h-7 rounded-full bg-papelEscuro font-bold">−</button>
        <span class="w-6 text-center text-sm font-bold">${i.qtd}</span>
        <button type="button" data-u="${k}" aria-label="Aumentar" class="w-7 h-7 rounded-full bg-papelEscuro font-bold">+</button>
      </div>`).join('');
    $('car-total').textContent = itens.every(i => !temPreco(i)) ? 'Valores a combinar' : 'Total: ' + Util.brl(total()) + (itens.some(i => !temPreco(i)) ? ' + a combinar' : '');
    $('car-enviar').href = loja.whatsapp ? Util.linkWhatsApp(loja.whatsapp, mensagem()) : '#';
  }

  window.Carrinho = {
    adicionar(p) {
      if (!p) return;
      const achado = itens.find(i => i.k === ident(p));
      if (achado) achado.qtd = Math.min(99, achado.qtd + 1);
      else itens.push({ k: ident(p), nome: p.nome, preco: temPreco(p) ? Number(p.preco) : null, qtd: 1 });
      salvar(); desenhar();
    }
  };
  $('car-abrir').addEventListener('click', () => $('car-painel').classList.toggle('hidden'));
  $('car-fechar').addEventListener('click', () => $('car-painel').classList.add('hidden'));
  $('car-limpar').addEventListener('click', () => { itens = []; salvar(); desenhar(); });
  $('car-obs').addEventListener('input', desenhar);
  $('car-itens').addEventListener('click', e => {
    const d = e.target.closest('[data-d]'), u = e.target.closest('[data-u]');
    if (d) { const i = itens[Number(d.dataset.d)]; i.qtd -= 1; if (i.qtd <= 0) itens.splice(Number(d.dataset.d), 1); }
    else if (u) { const i = itens[Number(u.dataset.u)]; i.qtd = Math.min(99, i.qtd + 1); }
    else return;
    salvar(); desenhar();
  });
  desenhar();
}

/* =========================== TELEGRAM (pago) =========================== */
function moduloTelegram(loja, el) {
  const cfg = loja.recursos.telegram || {};
  el.className = 'bg-papelEscuro/70 rounded-3xl p-5 sm:p-6 borda-artesanal sombra-quente flex flex-col sm:flex-row items-center justify-between gap-4';
  el.innerHTML = `
    <div class="text-center sm:text-left">
      <h2 class="font-serifa text-xl font-bold text-marrom">${Util.esc(cfg.titulo || 'Novidades no Telegram')}</h2>
      <p class="text-sm text-marromClaro mt-1">${Util.esc(cfg.descricao || 'Entre no nosso canal e receba as novidades da loja.')}</p>
    </div>
    <a href="${Util.esc(cfg.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-salvia hover:bg-salviaEscuro text-papel font-bold text-sm transition-colors shrink-0">✈️ Entrar no canal</a>`;
}

/* Registro. Ordem = ordem na página. O nome é o id do recurso em data/planos.js.
   O 3º item "true" indica componente flutuante (não ocupa uma seção da página). */
const MODULOS = [
  ['fachada', moduloFachada],
  ['radio', moduloRadio],
  ['info', moduloInfo],
  ['vitrine', moduloVitrine],
  ['catalogo', moduloCatalogo],
  ['lista', moduloLista],
  ['fotos', moduloFotos],
  ['telegram', moduloTelegram],
  ['bot', moduloBot, true],
  ['carrinho', moduloCarrinho, true]
];
