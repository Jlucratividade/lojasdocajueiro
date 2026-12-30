/* Loja GRATUITA (sem parceiros/<slug>/loja.json).
   A HOME grava os dados da loja no IndexedDB do aparelho quando ela é clicada; a página
   parceiro?p=<slug> lê daqui. Quem chega de fora (ex.: link no WhatsApp) e não tem esses dados
   vê o convite para abrir a loja pela HOME (https://lojasdocajueiro.com.br?p=<slug>).
   Ordem de busca nas páginas: 1) loja.json da loja  2) IndexedDB  3) aviso. */
const SITE_HOME = 'https://lojasdocajueiro.com.br';
const slugValido = s => /^[a-z0-9][a-z0-9-]*$/.test(s);

function bancoLocal() {
  return new Promise((ok, erro) => {
    const p = indexedDB.open('cajueiro', 1);
    p.onupgradeneeded = () => p.result.createObjectStore('lojas', { keyPath: 'slug' });
    p.onsuccess = () => ok(p.result);
    p.onerror = () => erro(p.error);
  });
}
async function operar(modo, acao) {
  const db = await bancoLocal();
  try {
    return await new Promise((ok, erro) => {
      const tx = db.transaction('lojas', modo);
      const req = acao(tx.objectStore('lojas'));
      tx.oncomplete = () => ok(req && req.result);
      tx.onerror = tx.onabort = () => erro(tx.error);
    });
  } finally { db.close(); }
}
async function salvarLojaLocal(reg) {
  try { sessionStorage.setItem('loja:' + reg.slug, JSON.stringify(reg)); } catch (e) {}   // reserva (navegação anônima)
  try { await operar('readwrite', s => s.put(reg)); } catch (e) { console.warn('IndexedDB indisponível', e); }
}
async function lerLojaLocal(slug) {
  try { const r = await operar('readonly', s => s.get(slug)); if (r) return r; } catch (e) {}
  try { return JSON.parse(sessionStorage.getItem('loja:' + slug)); } catch (e) { return null; }
}
/* a HOME chama com a lista atual: atualiza o que já foi salvo e apaga lojas que saíram do ar ou viraram pagas */
async function sincronizarLojasLocais(registros) {
  try {
    const atuais = new Map(registros.map(r => [r.slug, r]));
    const salvas = await operar('readonly', s => s.getAllKeys());
    await operar('readwrite', s => { salvas.forEach(k => atuais.has(k) ? s.put(atuais.get(k)) : s.delete(k)); });
  } catch (e) { console.warn('IndexedDB indisponível', e); }
}

/* monta o mesmo formato do loja.json a partir do registro salvo */
async function lojaDoBanco(slug) {
  if (!slugValido(slug)) return null;
  const l = await lerLojaLocal(slug);
  if (!l) return null;
  const G = l.galeria || {};
  const insta = String(l.instagram || '').replace(/^.*instagram\.com\/|^@|\/$/g, '');
  const destino = encodeURIComponent([l.rua, l.numero, l.bairro, l.cidade || 'Parnamirim'].filter(Boolean).join(', '));
  const itens = (Array.isArray(l.produtos) ? l.produtos : []).slice(0, 3);
  const item = p => ({ nome: String(p.nome || ''), descricao: String(p.descricao || ''), preco: Number(p.preco) || 0, disponivel: true });
  const produtos = itens.filter(p => p.tipo !== 'servico').map((p, i) => ({ codigo: 'P' + (i + 1), ...item(p), categoria: 'Produtos' }));
  const servicos = itens.filter(p => p.tipo === 'servico').map(p => ({ ...item(p), categoria: 'Serviços' }));
  return {
    doBanco: true, slug: l.slug, nome: l.nome, slogan: l.slogan || '', descricaoCurta: l.descricao || '', descricao: l.descricao || '',
    galeria: G.nome || 'Galeria do Cajueiro', fusoHorario: G.fusoHorario || 'America/Recife',
    imagens: { fachada: l.imagem || '', perfil: l.imagem || '' },
    whatsapp: l.tem_whatsapp ? l.telefone : '',
    endereco: l.atende_no_cliente ? null
      : { logradouro: l.rua || '', numero: l.numero || '', bairro: l.bairro || '', cidade: l.cidade || 'Parnamirim', uf: 'RN', lat: destino, lng: '' },
    regiao: l.area_atendida ? { texto: l.area_atendida, locais: [] } : null,
    horarios: l.horarios || {}, horarioTexto: l.horario || '',
    redes: insta ? [{ tipo:'instagram', rotulo:'@' + insta, url:'https://instagram.com/' + encodeURIComponent(insta) }] : [],
    produtos, principaisProdutos: produtos.map(p => p.nome).join(', '), servicos, anuncios: [], especialidades: [], categorias: [l.categoria], contratos: {},
    site: { nome:'Lojas do Cajueiro', dominio:'lojasdocajueiro.com.br', home:'index.html', termos:'/termos.html',
            politica:'/politica.html', cadastro:'cadastro.html', whatsapp: G.whatsapp || '', avisoCustos:'' }
  };
}

function telaSemPagina(slug) {
  const url = SITE_HOME + (slugValido(slug) ? '?p=' + slug : '');
  document.title = 'Loja sem página própria';
  document.body.innerHTML = `<div style="max-width:430px;margin:0 auto;padding:40px 22px;font-family:Inter,system-ui,sans-serif;line-height:1.55">
    <p style="font-size:17px">Esta loja ainda não tem página própria e precisa ser acessada pela HOME:
    <a href="${url}" style="color:#2f6b57;font-weight:600;word-break:break-all">${url}</a></p></div>`;
}
