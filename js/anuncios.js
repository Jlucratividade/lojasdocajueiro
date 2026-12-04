/* Publicidade. Dois formatos:
   - slide largo (home, posicao 'home')           → imagem 1200×300 px (4:1)
   - banner compacto "intruso" (lojas gratuitas) → pequeno, discreto, com imagem de 936×120 px
   Os anúncios ficam em dois arquivos JSON: dados/anuncios-home.json (slide da home) e dados/anuncios-lojas.json (banner das lojas gratuitas). Sem anúncio vigente, aparece o anúncio da casa ("Anuncie aqui"),
   que leva ao WhatsApp do criador do site (config.criador).
   IMPORTANTE: este componente define as classes do elemento recebido; monte-o dentro de um <div> próprio. */
const Anuncios = {
  /* Anúncios vigentes (datas inclusive, horário do RN) para a posição pedida */
  ativos(posicao, lojaId) {
    const hoje = Galeria.hoje();
    const lista = (Galeria.anuncios || {})[posicao === 'home' ? 'home' : 'lojas'] || [];
    return lista.filter(a =>
      a && a.imagem &&
      (!a.inicio || String(a.inicio) <= hoje) && (!a.fim || String(a.fim) >= hoje) &&
      !(lojaId && a.lojaId && a.lojaId === lojaId));
  },

  linkSeguro(l) { return /^https?:\/\//i.test(String(l || '')) ? String(l) : ''; },

  linkCriador(mensagem) {
    const c = (Galeria.config && Galeria.config.criador) || {};
    return Util.linkWhatsApp(c.whatsapp, mensagem);
  },

  montar(el, { posicao = 'home', lojaId = '', compacto = false } = {}) {
    let lista = Anuncios.ativos(posicao, lojaId);
    let i = lista.length ? Math.floor(Math.random() * lista.length) : 0; // começa em anúncio aleatório: chance igual a todos
    let pausado = false, timer = null;
    const intervalo = (Galeria.config.anuncios && Galeria.config.anuncios.intervaloMs) || 6000;
    const waCasa = () => Anuncios.linkCriador('Olá! Vi o espaço de publicidade da Galeria do Cajueiro e quero anunciar.');
    const imagemDe = a => a.imagem;

    el.setAttribute('aria-label', 'Publicidade');
    el.className = compacto
      ? 'mx-auto w-full max-w-[468px]'                                                  // pequeno e centralizado: não parece parte da loja
      : 'relative overflow-hidden rounded-3xl border border-marrom/15 sombra-quente bg-papelEscuro';

    /* ---------- anúncio da casa ---------- */
    function casa() {
      if (compacto) return `<a href="${Util.esc(waCasa())}" target="_blank" rel="noopener noreferrer"
          class="flex items-center justify-between gap-3 px-3 h-14 rounded-lg border border-dashed border-marrom/25 bg-papelEscuro/50 text-xs text-marromClaro hover:bg-papelEscuro transition-colors">
          <span>Anuncie aqui</span><span class="font-bold text-marrom whitespace-nowrap">Quero anunciar →</span></a>`;
      return `<div class="relative aspect-[4/1] min-h-[88px]"><a href="${Util.esc(waCasa())}" target="_blank" rel="noopener noreferrer"
          class="absolute inset-0 flex items-center justify-between gap-3 px-5 sm:px-10 bg-gradient-to-r from-marrom to-marromClaro text-papel group">
          <span class="min-w-0">
            <span class="block font-artesanal text-2xl sm:text-5xl leading-none">Seu anúncio aqui</span>
            <span class="hidden sm:block text-sm lg:text-base text-papel/85 mt-1">Divulgue sua marca para quem visita o Maior Cajueiro do Mundo.</span>
          </span>
          <span class="shrink-0 px-3 py-1.5 sm:px-5 sm:py-2.5 rounded-2xl bg-mostarda text-marrom text-xs sm:text-sm font-bold group-hover:bg-amber-500 transition-colors">Quero anunciar</span>
        </a></div>`;
    }

    function imagem(a, ativo) {
      const src = imagemDe(a);
      return `<img src="${Util.esc(Util.otimizar(src, compacto ? 936 : 1400))}" data-src="${Util.esc(src)}" alt="${Util.esc(a.alt || a.anunciante || 'Publicidade')}"
          class="${compacto ? 'block w-full h-auto rounded-lg border border-marrom/10' : 'w-full h-full object-cover'}" ${ativo ? '' : 'loading="lazy"'}>`;
    }

    /* ---------- slide largo (home) ---------- */
    function slide(a, ativo) {
      const link = Anuncios.linkSeguro(a.link);
      return `<div class="absolute inset-0 transition-opacity duration-500 ${ativo ? 'opacity-100' : 'opacity-0 pointer-events-none'}" data-slide ${ativo ? '' : 'aria-hidden="true"'}>
        ${link ? `<a href="${Util.esc(link)}" target="_blank" rel="noopener noreferrer sponsored" class="block w-full h-full" ${ativo ? '' : 'tabindex="-1"'}>${imagem(a, ativo)}</a>` : imagem(a, ativo)}
      </div>`;
    }
    function htmlLargo() {
      if (!lista.length) return casa() + `<span class="absolute top-2 left-3 text-[10px] font-bold uppercase tracking-wider bg-black/40 text-white px-2 py-0.5 rounded-full pointer-events-none">Publicidade</span>`;
      return `
        <div class="relative aspect-[4/1] min-h-[88px]">${lista.map((a, k) => slide(a, k === i)).join('')}</div>
        <span class="absolute top-2 left-3 text-[10px] font-bold uppercase tracking-wider bg-black/50 text-white px-2 py-0.5 rounded-full pointer-events-none">Publicidade</span>
        ${lista.length > 1 ? `
          <button type="button" data-d="-1" aria-label="Anúncio anterior" class="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-papel/85 hover:bg-white text-marrom shadow flex items-center justify-center">‹</button>
          <button type="button" data-d="1" aria-label="Próximo anúncio" class="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-papel/85 hover:bg-white text-marrom shadow flex items-center justify-center">›</button>
          <div class="absolute bottom-2 inset-x-0 flex justify-center gap-1.5">
            ${lista.map((_, k) => `<button type="button" data-k="${k}" aria-label="Ir para o anúncio ${k + 1}" class="h-1.5 rounded-full transition-all ${k === i ? 'w-5 bg-white' : 'w-1.5 bg-white/60'}"></button>`).join('')}
          </div>` : ''}`;
    }

    /* ---------- banner compacto (lojas) ---------- */
    function htmlCompacto() {
      const rotulo = '<p class="text-[10px] uppercase tracking-wider text-marromClaro/70 text-right mb-0.5">Publicidade</p>';
      if (!lista.length) return rotulo + casa();
      const a = lista[i], link = Anuncios.linkSeguro(a.link);
      return rotulo + (link ? `<a href="${Util.esc(link)}" target="_blank" rel="noopener noreferrer sponsored" class="block">${imagem(a, true)}</a>` : imagem(a, true)) +
        (lista.length > 1 ? `<div class="flex justify-center gap-1 mt-1.5">${lista.map((_, k) => `<button type="button" data-k="${k}" aria-label="Ver anúncio ${k + 1}" class="h-1 rounded-full transition-all ${k === i ? 'w-4 bg-marrom/50' : 'w-1 bg-marrom/20'}"></button>`).join('')}</div>` : '');
    }

    function desenhar() {
      clearInterval(timer);
      el.innerHTML = compacto ? htmlCompacto() : htmlLargo();
      // imagem quebrada: tenta a original; se falhar, tira o anúncio da lista
      el.querySelectorAll('img').forEach(im => im.addEventListener('error', () => {
        if (im.dataset.o !== '1' && im.dataset.src && im.src !== im.dataset.src) { im.dataset.o = '1'; im.src = im.dataset.src; return; }
        const a = lista.find(x => imagemDe(x) === im.dataset.src);
        lista = lista.filter(x => x !== a); i = 0; desenhar();
      }));
      if (lista.length > 1) timer = setInterval(() => { if (!pausado && !document.hidden) ir(1); }, intervalo);
    }

    function ir(d) { i = (i + d + lista.length) % lista.length; desenhar(); }

    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.d) ir(Number(b.dataset.d)); else if (b.dataset.k) { i = Number(b.dataset.k); desenhar(); }
    });
    el.addEventListener('mouseenter', () => pausado = true);
    el.addEventListener('mouseleave', () => pausado = false);
    el.addEventListener('focusin', () => pausado = true);
    el.addEventListener('focusout', () => pausado = false);
    let x0 = null;
    el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', e => {
      if (x0 === null || lista.length < 2) return;
      const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) ir(dx < 0 ? 1 : -1); x0 = null;
    });
    desenhar();
  }
};
