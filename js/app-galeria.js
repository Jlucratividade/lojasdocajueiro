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

  try {
    const indice = await Galeria.carregarIndice();
    const resultados = await Promise.allSettled(indice.map(id => Galeria.carregarLoja(id)));
    lojas = resultados.filter(r => r.status === 'fulfilled').map(r => r.value).filter(l => l && l.id && l.nome);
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

  const RECURSOS = [
    ['radio', '📻', 'Rádio'],
    ['vitrine', '🛍️', 'Vitrine'],
    ['bot', '💬', 'Atendimento'],
    ['fotos', '📷', 'Fotos']
  ];

  // Endereço limpo (/id/) no site publicado; em file:// abre o index.html da pasta
  const linkLoja = id => encodeURIComponent(id) + (location.protocol === 'file:' ? '/index.html' : '/');

  function cartao(l) {
    const st = Util.statusLoja(l.horario);
    const capa = l.capa ? Util.otimizar(l.capa, 800) : Util.ilustracao(l.icone || 'loja');
    const fallback = l.capa || Util.ilustracao(l.icone || 'loja');
    const selos = RECURSOS.filter(([k]) => l.recursos && l.recursos[k])
      .map(([, emoji, nome]) => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-papelEscuro text-[11px] font-bold">${emoji} ${nome}</span>`).join('');
    return `
      <a href="${linkLoja(l.id)}" class="card-loja group flex flex-col bg-papel rounded-3xl overflow-hidden border border-marrom/15 sombra-quente">
        <div class="relative aspect-[4/3] bg-papelEscuro overflow-hidden">
          <img src="${Util.esc(capa)}" alt="" loading="lazy"
               onerror="this.onerror=null;this.src='${fallback.replace(/'/g, '%27')}';"
               class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
          ${l.categoria ? `<span class="absolute top-3 left-3 bg-marrom/85 text-papel text-[11px] font-bold px-2.5 py-1 rounded-full">${Util.esc(l.categoria)}</span>` : ''}
          ${st ? `<span class="absolute top-3 right-3 text-[11px] font-bold px-2.5 py-1 rounded-full ${st.aberto ? 'bg-salvia text-white' : 'bg-white/90 text-marromClaro'}">${st.aberto ? '● Aberto' : 'Fechado'}</span>` : ''}
        </div>
        <div class="p-5 flex flex-col gap-2 flex-1">
          <h2 class="font-serifa text-xl font-bold text-marrom group-hover:text-terracota transition-colors leading-tight">${Util.esc(l.nome)}</h2>
          <p class="text-sm text-marromClaro leading-relaxed">${Util.esc(l.slogan || l.descricao || '')}</p>
          ${l.referencia ? `<p class="text-xs text-marromClaro flex items-start gap-1.5">${Util.icones.pin.replace('w-4 h-4', 'w-3.5 h-3.5 shrink-0 mt-0.5')}<span>${Util.esc(l.referencia)}</span></p>` : ''}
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
        ...((l.recursos && l.recursos.vitrine && l.recursos.vitrine.produtos) || []).map(p => p.nome + ' ' + (p.categoria || ''))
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
