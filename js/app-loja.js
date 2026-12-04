/* Página de uma loja: carrega dados/lojas/<id>.json e monta apenas os recursos que a loja possui */
(async function () {
  const conteudo = document.getElementById('conteudo');
  const cabecalho = document.getElementById('cabecalho');
  const rodape = document.getElementById('rodape');

  function naoEncontrada() {
    document.title = 'Loja não encontrada • Galeria do Cajueiro';
    cabecalho.innerHTML = '';
    conteudo.innerHTML = `<div class="text-center py-16 space-y-3">
      <p class="font-artesanal text-5xl text-marrom">Ops!</p>
      <p class="text-marromClaro">Não encontramos essa loja.</p>
      <a href="index.html" class="inline-block px-5 py-2.5 rounded-2xl bg-marrom text-papel font-semibold text-sm">Ver todas as lojas</a></div>`;
  }

  // Página gerada em /<id>/ define window.LOJA_ID; loja.html?id=... continua funcionando
  const id = window.LOJA_ID || Util.param('id');
  if (!id || !/^[a-z0-9-]+$/i.test(id)) return naoEncontrada();

  let loja;
  try { await Galeria.carregarBase(); loja = await Galeria.carregarLoja(id); } catch (_) { return naoEncontrada(); }
  if (!loja) return naoEncontrada();
  loja.recursos = loja.recursos || {};

  document.title = `${loja.nome} • Galeria do Cajueiro`;

  const st = Util.statusLoja(loja.horario);
  cabecalho.innerHTML = `
    <div class="bg-papelEscuro/70 rounded-3xl p-5 sm:p-6 borda-artesanal sombra-quente flex flex-col md:flex-row items-center justify-between gap-4">
      <div class="flex items-center gap-4 text-center md:text-left">
        <div class="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-papel flex items-center justify-center shadow-inner border border-marrom/15 shrink-0 overflow-hidden">
          ${loja.logo
            ? `<img src="${Util.esc(loja.logo)}" alt="Logo ${Util.esc(loja.nome)}" class="w-full h-full object-cover">`
            : `<img src="${Util.esc(Util.ilustracao(loja.icone || 'loja'))}" alt="" class="w-full h-full object-cover">`}
        </div>
        <div>
          <h1 class="font-artesanal text-4xl sm:text-5xl font-bold text-marrom leading-none tracking-wide">${Util.esc(loja.nome)}</h1>
          ${loja.slogan ? `<p class="font-serifa italic text-sm sm:text-base text-marromClaro mt-1">~ ${Util.esc(loja.slogan)} ~</p>` : ''}
          ${st ? `<p class="mt-2 inline-block text-xs font-bold px-2.5 py-1 rounded-full ${st.aberto ? 'bg-salvia text-white' : 'bg-papel text-marromClaro border border-marrom/15'}">${Util.esc(st.texto)}</p>` : ''}
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-center gap-3">
        ${loja.redes.instagram ? `<a href="${Util.esc(Util.linkInstagram(loja.redes.instagram))}" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-papel hover:bg-white text-marrom border border-marrom/20 transition-all shadow-sm text-sm font-semibold"><span class="text-terracota">${Util.icones.instagram}</span> @${Util.esc(String(loja.redes.instagram).replace(/^@/, ''))}</a>` : ''}
        ${loja.contato.whatsapp ? `<a href="${Util.esc(Util.linkWhatsApp(loja.contato.whatsapp, `Olá! Vim pela Galeria do Cajueiro e gostaria de falar com a ${loja.nome}.`))}" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-salvia hover:bg-salviaEscuro text-papel transition-all shadow-sm text-sm font-semibold">${Util.icones.whatsapp} Falar com a loja</a>` : ''}
      </div>
    </div>
    ${loja.descricao ? `<p class="mt-4 px-2 text-sm sm:text-base leading-relaxed text-marromClaro">${Util.esc(loja.descricao)}</p>` : ''}`;

  rodape.innerHTML = `
    <p class="font-serifa italic text-base text-marrom mb-1">${Util.esc(loja.nome)}${loja.slogan ? ' • ' + Util.esc(loja.slogan) : ''}</p>
    <p>Parte da <a href="index.html" class="underline hover:text-marrom">Galeria do Cajueiro</a> • Pirangi do Norte, RN</p>
    <button id="btn-agora" type="button" class="mt-3 px-4 py-2 rounded-2xl border border-marrom/25 bg-papel hover:bg-white text-xs font-semibold">🔄 Sou lojista: ver minha loja agora</button>`;
  document.getElementById('btn-agora').addEventListener('click', () => Galeria.atualizarAgora());

  // Monta os módulos liberados (grátis ou com contrato válido), na ordem de MODULOS (modulos.js)
  conteudo.innerHTML = '';
  for (const [nome, montar, flutuante] of MODULOS) {
    if (!Galeria.disponivel(loja, nome)) continue;
    if (flutuante) { try { montar(loja, null); } catch (e) { console.error(e); } continue; }
    const secao = document.createElement('section');
    conteudo.appendChild(secao);
    try { await montar(loja, secao); } catch (e) { console.error('Módulo ' + nome, e); secao.remove(); }
  }
})();
