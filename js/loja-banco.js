/* Loja cadastrada pelo WhatsApp (sem parceiros/<slug>/loja.json): monta a página com os dados do Supabase.
   URL e chave publishable são as mesmas do index.html. */
async function lojaDoBanco(slug) {
  const URL_BANCO = 'https://nzixzyzjstkstjqvqngl.supabase.co';
  const CHAVE = 'sb_publishable_k-S4Ca39W2x6vWolDUp95g_sCozXukx';
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) return null;
  const CH = 'cajueiro-banco-v2';   // a mesma cópia que a home guarda
  let c = null; try { c = JSON.parse(localStorage.getItem(CH)); } catch (e) {}
  let G = {}; try { G = (await (await fetch('lojas.json', { cache:'no-cache' })).json()).galeria; } catch (e) {}
  const idade = c ? Date.now() - c.em : -1;
  const recente = c && idade >= 0 && idade < (Number(G.atualizarBancoMinutos ?? 60) || 0) * 60000;
  let l = c && c.lista.find(x => x.slug === slug);
  if (!recente || !l) {   // cópia vencida, ou link direto para loja que este aparelho ainda não tem
    try {
      const col = 'slug,nome,slogan,categoria,subcategoria,bairro,rua,numero,cidade,telefone,tem_whatsapp,descricao,horario,horarios,instagram,imagem,pagina';
      const r = await fetch(`${URL_BANCO}/rest/v1/lojas?select=${col}&order=ordem,nome`, { headers:{ apikey: CHAVE }, cache:'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const lista = await r.json();
      l = lista.find(x => x.slug === slug);
      localStorage.setItem(CH, JSON.stringify({ em: Date.now(), lista }));
    } catch (e) { console.warn('Supabase indisponível', e); }
  }
  if (!l) return null;
  const insta = String(l.instagram || '').replace(/^.*instagram\.com\/|^@|\/$/g, '');
  const destino = encodeURIComponent(`${l.rua} ${l.numero || ''}, ${l.bairro}, ${l.cidade || 'Parnamirim'}`);
  return {
    doBanco: true, slug: l.slug, nome: l.nome, slogan: l.slogan || '', descricaoCurta: l.descricao || '', descricao: l.descricao || '',
    galeria: G.nome || 'Galeria do Cajueiro', fusoHorario: G.fusoHorario || 'America/Recife',
    imagens: { fachada: l.imagem || '', perfil: l.imagem || '' },
    whatsapp: l.tem_whatsapp ? l.telefone : '',
    endereco: { logradouro: l.rua, numero: l.numero, bairro: l.bairro, cidade: l.cidade || 'Parnamirim', uf: 'RN', lat: destino, lng: '' },
    horarios: l.horarios || {}, horarioTexto: l.horario || '',
    redes: insta ? [{ tipo:'instagram', rotulo:'@' + insta, url:'https://instagram.com/' + encodeURIComponent(insta) }] : [],
    produtos: [], servicos: [], anuncios: [], especialidades: [], categorias: [l.categoria], contratos: {},
    site: { nome:'Lojas do Cajueiro', dominio:'lojasdocajueiro.com.br', home:'index.html', termos:'/termos.html',
            politica:'/politica.html', cadastro:'cadastro.html', whatsapp: G.whatsapp || '', avisoCustos:'' }
  };
}
