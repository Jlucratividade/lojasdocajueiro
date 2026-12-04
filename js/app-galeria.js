/* Página inicial: lista, busca e filtros das lojas */
(async function () {
  document.getElementById('emblema').innerHTML = Util.emblemaCaju;

  const grade = document.getElementById('grade');
  const busca = document.getElementById('busca');
  const btnAberto = document.getElementById('filtro-aberto');
  const chipsCat = document.getElementById('chips-categorias');
  const resumo = document.getElementById('resumo');

  let lojas = [];
  let categoria = '';
  let soAbertas = false;

  /* ---- espaços do topo: publicidade, rádio da Galeria e contato do criador ---- */
  function montarEspacos() {
    // Os componentes definem as próprias classes; por isso entram num <div> interno e a seção mantém a largura da página
    const dentro = id => { const s = document.getElementById(id); const d = document.createElement('div'); s.appendChild(d); return d; };
    const r = Galeria.config.radioSite || {};
    montarRadio(dentro('radio-site'), { nome: r.nome || 'Rádio da Galeria', streamUrl: r.streamUrl, descricao: r.descricao });
    Anuncios.montar(dentro('publicidade-topo'), { posicao: 'home' });
    montarCriador();
  }

  function montarCriador() {
    const c = Galeria.config.criador || {};
    const caixa = document.getElementById('criador');
    if (!Util.somenteDigitos(c.whatsapp)) return;
    const fone = Util.telefoneBR(c.whatsapp);
    const link = Util.linkWhatsApp(c.whatsapp, 'Olá! Vi a Galeria do Cajueiro e quero conversar sobre ter minha loja ou meu anúncio no site.');
    caixa.classList.remove('hidden');
    caixa.innerHTML = `
      <div class="bg-papelEscuro/70 rounded-3xl p-6 sm:p-8 borda-artesanal sombra-quente flex flex-col md:flex-row items-center gap-6 text-center md:text-left">
        <div class="w-16 h-16 rounded-2xl bg-papel flex items-center justify-center border border-marrom/15 shrink-0 p-2">${Util.emblemaCaju}</div>
        <div class="flex-1">
          <p class="text-xs font-bold uppercase tracking-widest text-salvia">Quer estar aqui?</p>
          <h2 class="font-serifa text-xl sm:text-2xl font-bold text-marrom leading-tight mt-0.5">Sua loja ou sua marca na Galeria do Cajueiro</h2>
          <p class="text-sm text-marromClaro mt-1">Fale direto com ${c.nome ? Util.esc(c.nome) + ', ' : ''}quem criou a galeria.</p>
        </div>
        <div class="flex flex-col items-center gap-1.5 shrink-0">
          <a href="${Util.esc(link)}" target="_blank" rel="noopener noreferrer"
             class="inline-flex items-center gap-2.5 pl-4 pr-5 py-3 rounded-full bg-salvia hover:bg-salviaEscuro text-papel font-bold shadow-md hover:-translate-y-0.5 transition-all">
            ${Util.icones.whatsapp.replace('w-4 h-4', 'w-5 h-5')}
            <span class="tracking-wide">${Util.esc(fone)}</span>
          </a>
          <button id="copiar-fone" type="button" class="text-xs text-marromClaro hover:text-marrom underline underline-offset-2">Copiar número</button>
        </div>
      </div>`;
    document.getElementById('copiar-fone').addEventListener('click', async e => {
      try { await navigator.clipboard.writeText(fone); e.target.textContent = 'Copiado ✓'; } catch (_) { e.target.textContent = fone; }
      setTimeout(() => { e.target.textContent = 'Copiar número'; }, 1800);
    });
    const rod = document.getElementById('rodape-criador');
    if (rod) rod.textContent = c.nome ? ` • criado por ${c.nome}` : '';
  }

  try {
    const indice = await Galeria.carregarIndice();
    montarEspacos();
    const resultados = await Promise.allSettled(indice.map(id => Galeria.carregarLoja(id)));
    lojas = resultados.filter(r => r.status === 'fulfilled').map(r => r.value).filter(l => l && l.slug && l.nome);
  } catch (e) {
    grade.innerHTML = '<p class="col-span-full text-center text-terracota py-10">Não foi possível carregar as lojas agora. Tente novamente em instantes.</p>';
    return;
  }

  // Ordem estável porém variada a cada visita para dar visibilidade igual a todas as lojas
  lojas.sort(() => Math.random() - 0.5);

  const categorias = [...new Set(lojas.map(l => l.categoria).filter(Boolean))].sort();
  function desenharChips() {
    chipsCat.innerHTML = '';
    [['', 'Todas'], ...categorias.map(c => [c, c])].forEach(([valor, rotulo]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = rotulo;
      b.setAttribute('aria-pressed', String(categoria === valor));
      b.className = 'px-4 py-2 rounded-full border text-sm font-semibold transition-colors ' +
        (categoria === valor ? 'bg-marrom text-papel border-marrom' : 'bg-papel border-marrom/25 hover:bg-white');
      b.addEventListener('click', () => { categoria = valor; desenharChips(); desenhar(); });
      chipsCat.appendChild(b);
    });
  }

  // Endereço limpo (/id/) no site publicado; em file:// abre o index.html da pasta
  const linkLoja = id => encodeURIComponent(id) + (location.protocol === 'file:' ? '/index.html' : '/');

  function cartao(l) {
    const st = Util.statusLoja(l.horario);
    const capaUrl = Util.capa(l);
    const capa = capaUrl ? Util.otimizar(capaUrl, 800) : Util.ilustracao(l.icone || 'loja');
    const fallback = capaUrl || Util.ilustracao(l.icone || 'loja');
    const selos = Object.entries(Galeria.planos.recursos)
      .filter(([k, d]) => d.selo && Galeria.disponivel(l, k))
      .map(([, d]) => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-papelEscuro text-[11px] font-bold">${Util.esc(d.selo)} ${Util.esc(d.nome.split(' (')[0])}</span>`).join('');
    return `
      <a href="${Util.esc(linkLoja(l.slug))}" class="card-loja group flex flex-col bg-papel rounded-3xl overflow-hidden border border-marrom/15 sombra-quente">
        <div class="relative aspect-[4/3] bg-papelEscuro overflow-hidden">
          <img src="${Util.esc(capa)}" alt="" loading="lazy"
               data-fb="${Util.esc(fallback)}"
               class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
          ${l.categoria ? `<span class="absolute top-3 left-3 bg-marrom/85 text-papel text-[11px] font-bold px-2.5 py-1 rounded-full">${Util.esc(l.categoria)}</span>` : ''}
          ${st ? `<span class="absolute top-3 right-3 text-[11px] font-bold px-2.5 py-1 rounded-full ${st.aberto ? 'bg-salvia text-white' : 'bg-white/90 text-marromClaro'}">${st.aberto ? '● Aberto' : 'Fechado'}</span>` : ''}
        </div>
        <div class="p-5 flex flex-col gap-2 flex-1">
          <h2 class="font-serifa text-xl font-bold text-marrom group-hover:text-terracota transition-colors leading-tight">${Util.esc(l.nome)}</h2>
          <p class="text-sm text-marromClaro leading-relaxed">${Util.esc(l.slogan || l.descricao || '')}</p>
          ${l.endereco.referencia ? `<p class="text-xs text-marromClaro flex items-start gap-1.5">${Util.icones.pin.replace('w-4 h-4', 'w-3.5 h-3.5 shrink-0 mt-0.5')}<span>${Util.esc(l.endereco.referencia)}</span></p>` : ''}
          <div class="flex flex-wrap gap-1.5 mt-auto pt-2">${selos}</div>
        </div>
      </a>`;
  }

  function desenhar() {
    const termo = Util.semAcento(busca.value).trim();
    const lista = lojas.filter(l => {
      if (categoria && l.categoria !== categoria) return false;
      if (soAbertas) { const st = Util.statusLoja(l.horario); if (!st || !st.aberto) return false; }
      if (!termo) return true;
      const palheiro = Util.semAcento([
        l.nome, l.slogan, l.descricao, l.categoria, ...(l.tags || []),
        ...(l.produtos || []).map(p => p.nome + ' ' + (p.categoria || ''))
      ].join(' '));
      return termo.split(/\s+/).every(t => palheiro.includes(t));
    });
    resumo.textContent = `${lista.length} ${lista.length === 1 ? 'loja encontrada' : 'lojas encontradas'}`;
    grade.innerHTML = lista.length ? lista.map(cartao).join('')
      : '<p class="col-span-full text-center text-marromClaro py-10">Nenhuma loja encontrada com esses filtros.</p>';
  }

  busca.addEventListener('input', desenhar);
  btnAberto.addEventListener('click', () => {
    soAbertas = !soAbertas;
    btnAberto.setAttribute('aria-pressed', String(soAbertas));
    btnAberto.className = 'px-4 py-2 rounded-full border text-sm font-semibold transition-colors ' +
      (soAbertas ? 'bg-salvia text-white border-salvia' : 'bg-papel border-marrom/25 hover:bg-white');
    desenhar();
  });

  desenharChips();
  desenhar();
})();
