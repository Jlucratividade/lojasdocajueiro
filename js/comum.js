/* =====================================================================
   comum.js · código compartilhado pelas páginas internas (loja, carrinho...)
   ===================================================================== */

/* QUAL LOJA (PARCEIRO) E QUAL PÁGINA.
   Todas as lojas usam o mesmo parceiro.html; a loja vem da URL OPERACIONAL:
     /parceiro?p=mm-artesanato                    → página inicial da loja
     /parceiro?p=mm-artesanato&pagina=catalogo    → catálogo (e assim por diante)
   (o endereço antigo parceiro.html?parceiro=...&pagina=... continua funcionando)
   A URL PÚBLICA, a que o Google indexa e que se compartilha, é /parceiro/mm-artesanato/
   (arquivo parceiro/mm-artesanato/index.html, gerado por ferramentas/gerar_paginas.py).
   O JSON de cada loja fica em parceiros/<parceiro>/loja.json.
   Para usar outro endereço de JSON, troque LOJA_JSON_URL (precisa ser uma URL
   que o navegador consiga ler: mesmo site, GitHub Pages ou raw.githubusercontent.com). */
const _q = new URLSearchParams(location.search);
const PARCEIRO = (_q.get('p') || _q.get('parceiro') || '').trim().toLowerCase();
const LOJA_JSON_URL = `parceiros/${PARCEIRO}/loja.json`;
const PAGINAS_LOJA = ['index', 'catalogo', 'carrinho', 'sobre', 'webradio', 'loja', 'links', 'bot'];
const urlPagina = (pagina, parceiro = PARCEIRO) =>      // navegação interna: sempre a URL operacional
  `parceiro?p=${encodeURIComponent(parceiro)}` + (pagina && pagina !== 'index' ? `&pagina=${encodeURIComponent(pagina)}` : '');
const urlPublica = (parceiro = PARCEIRO) => LOJA?.doBanco ? `${location.origin}/?p=${encodeURIComponent(parceiro)}` : `${location.origin}/parceiro/${encodeURIComponent(parceiro)}/`;   // para compartilhar

let LOJA, SITE;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const preco = v => Number(v).toLocaleString('pt-BR', { style:'currency', currency:'BRL' });
const ASSINATURA_ZAP = '\n\n— via lojasdocajueiro.com.br';   // crédito ao site em toda mensagem que chega a uma loja
const comAssinatura = msg => /lojasdocajueiro/i.test(msg) ? msg : msg + ASSINATURA_ZAP;
const wa = msg => `https://wa.me/${LOJA.whatsapp}?text=${encodeURIComponent(comAssinatura(msg))}`;   // mensagem PARA A LOJA
/* bloqueado(k), recursoAtivo(k), contratoDe(k)... vêm de js/contratos.js (carregado antes deste arquivo) */


/* =====================================================================
   WHATSAPP MASCARADO
   No JSON o número NÃO fica em claro: vira uma palavra de letras, por ex.
   5584900000001 → "azmukowujisepw". Cada dígito é deslocado conforme a sua
   posição (por isso dígitos repetidos não geram letras repetidas) e a última
   letra é de conferência: se o texto for editado errado, o número é
   rejeitado em vez de abrir o WhatsApp de outra pessoa.
   ⚠ Isso só esconde o número de quem lê o JSON ou o código da página por
   cima (robôs de coleta de contatos). Não é criptografia: o navegador
   precisa do número para abrir o WhatsApp, então ele continua descobrível.
   ATENÇÃO: mascarar() e desmascarar() existem idênticas em js/comum.js,
   paginas/index.html, cadastro.html e index.html. Se mudar uma, mude as quatro.
   ===================================================================== */
const _CHAVE_ZAP = 'cajueiro';
const _so = s => String(s ?? '').replace(/\D/g, '');
function mascararZap(num) {
  const d = _so(num); if (!d) return '';
  const L = i => String.fromCharCode(97 + i);
  const corpo = [...d].map((c, i) => L((+c + _CHAVE_ZAP.charCodeAt(i % _CHAVE_ZAP.length) + i) % 26)).join('');
  const conf = [...d].reduce((s, c, i) => s + (+c) * (i + 1), 0) % 26;
  return corpo + L(conf);
}
function desmascararZap(txt) {                    // devolve só dígitos, ou '' se o texto for inválido
  const t = String(txt ?? '').trim().toLowerCase();
  if (!/^[a-z]{11,}$/.test(t)) return '';
  const corpo = t.slice(0, -1); let d = '';
  for (let i = 0; i < corpo.length; i++) {
    const x = ((corpo.charCodeAt(i) - 97 - _CHAVE_ZAP.charCodeAt(i % _CHAVE_ZAP.length) - i) % 26 + 26) % 26;
    if (x > 9) return '';
    d += x;
  }
  const conf = [...d].reduce((s, c, i) => s + (+c) * (i + 1), 0) % 26;
  return conf === t.charCodeAt(t.length - 1) - 97 ? d : '';
}

/* ---- ícones ---- */
const P = {
  arrowLeft:'<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  cart:'<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>',
  plus:'<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  minus:'<line x1="5" y1="12" x2="19" y2="12"/>',
  search:'<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.7" y2="16.7"/>',
  lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  bag:'<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  whatsapp:'<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/>',
  box:'<path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z"/><polyline points="3.3 7 12 12 20.7 7"/><line x1="12" y1="22" x2="12" y2="12"/>'
};
const I = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.box}</svg>`;

/* ---- imagens (padrão geométrico quando o JSON não traz imagem) ---- */
const PALETAS = [['#2f6b57','#efe3cc','#c46a3b'],['#b5643c','#f3e6d0','#2f6b57'],['#7a8f4e','#f1ead6','#8c5a3c'],['#3d5a6c','#efe6d6','#d09a4a']];
function placeholder(n) {
  const [a, b, c] = PALETAS[n % PALETAS.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><defs><pattern id="p" width="44" height="44" patternUnits="userSpaceOnUse"><rect width="44" height="44" fill="${b}"/><path d="M22 4 40 22 22 40 4 22Z" fill="${a}"/><path d="M22 13 31 22 22 31 13 22Z" fill="${c}"/></pattern></defs><rect width="300" height="300" fill="url(#p)"/></svg>`;
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
}
const bg = (src, n = 0) => src ? `url("${src}")` : placeholder(n);
const applyBg = root => root.querySelectorAll('[data-bg]').forEach(el => el.style.backgroundImage = el.dataset.bg);
const idxProduto = p => { let i = LOJA.produtos.indexOf(p); if (i < 0) i = LOJA.produtos.length + (LOJA.servicos || []).indexOf(p); return Math.max(0, i); };
const thumb = (p, tam) => `<div class="th" style="width:${tam}px;height:${tam}px" data-bg="${esc(bg(p.imagem, idxProduto(p)))}"></div>`;

/* ---- produtos e serviços ---- */
const existeProduto = () => LOJA.produtos.length > 0;
const existeServico = () => LOJA.servicos.length > 0;
const precoDe = p => p.preco > 0 ? (p.aPartirDe ? 'A partir de ' : '') + preco(p.preco) : 'Sob consulta';
/* categorias de uma lista: primeiro a ordem de "categorias" do JSON, o resto no fim */
function catsDe(lista) {
  const dos = [...new Set(lista.map(p => p.categoria || 'Outros'))];
  const ordem = (LOJA.categorias || []).filter(c => dos.includes(c));
  return [...ordem, ...dos.filter(c => !ordem.includes(c))];
}
const tags = p => Array.isArray(p.tags) ? p.tags.join(' ') : '';

/* ---- aviso rápido ---- */
let _toastT;
function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('on');
  clearTimeout(_toastT); _toastT = setTimeout(() => t.classList.remove('on'), 2200);
}

/* =====================================================================
   CARRINHO  (guardado no aparelho do cliente: localStorage, uma chave por loja)
   formato: { "MM-001": 2, "MM-004": 1 }  → código: quantidade
   ===================================================================== */
const chaveCarrinho = () => 'carrinho:' + LOJA.slug;
let _mem = {};
function lerCarrinho() {
  try { return JSON.parse(localStorage.getItem(chaveCarrinho()) || '{}'); } catch { return _mem; }
}
function salvarCarrinho(c) {
  _mem = c;
  try { localStorage.setItem(chaveCarrinho(), JSON.stringify(c)); } catch {}
}
const qtd = cod => lerCarrinho()[cod] || 0;
function mudar(cod, delta) {
  const c = lerCarrinho(), n = Math.max(0, (c[cod] || 0) + delta);
  if (n) c[cod] = n; else delete c[cod];
  salvarCarrinho(c); return n;
}
function totais() {
  const c = lerCarrinho();
  const itens = LOJA.produtos.filter(p => c[p.codigo] && p.disponivel !== false)
    .map(p => ({ ...p, qtd:c[p.codigo], sub:c[p.codigo] * p.preco }));
  return { itens, n: itens.reduce((s, i) => s + i.qtd, 0), total: itens.reduce((s, i) => s + i.sub, 0) };
}

/* =====================================================================
   CARREGAMENTO DO JSON
   ===================================================================== */
async function carregarLoja() {
  try {
    let r = null, falha = null;
    try { r = await fetch(LOJA_JSON_URL, { cache:'no-cache' }); } catch (x) { falha = x; }
    if (r && r.ok) LOJA = await r.json();
    else if (!(LOJA = await lojaDoBanco(PARCEIRO))) {
      if (r && r.status === 404) { telaSemPagina(PARCEIRO); return new Promise(() => {}); }   // para aqui: o aviso fica na tela
      throw falha || new Error('HTTP ' + r.status);
    }
  } catch (e) {
    const local = location.protocol === 'file:';
    document.body.innerHTML = `<div style="max-width:430px;margin:0 auto;padding:32px 22px;font-family:system-ui,sans-serif;line-height:1.5">
      <h2 style="margin:0 0 8px">Não foi possível carregar a loja</h2>
      <p>${local ? 'O navegador não deixa ler o <b>loja.json</b> ao abrir o arquivo com duplo clique. Abra por um servidor: no GitHub Pages, ou no computador com <code>python3 -m http.server</code> na pasta e depois <code>http://localhost:8000</code>.'
                 : 'Confira se o endereço do JSON está certo (<code>LOJA_JSON_URL</code> em js/comum.js) e se o parceiro existe em <code>parceiros/</code> e se o arquivo é um JSON válido.'}</p>
      <p style="color:#777;font-size:13px">Detalhe: ${esc(e.message)}</p></div>`;
    throw e;
  }
  LOJA.produtos = LOJA.produtos || [];             // loja só de serviços (ou só de produtos) também funciona
  LOJA.servicos = LOJA.servicos || [];
  LOJA.site = LOJA.site || {};
  /* endereços das páginas desta loja: todos apontam para parceiro?p=...&pagina=... */
  LOJA.paginas = {
    estabelecimento: urlPagina('index'), loja: urlPagina('loja'), carrinho: urlPagina('carrinho'),
    catalogo: urlPagina('catalogo'), bot: urlPagina('bot'), webradio: urlPagina('webradio'),
    sobre: urlPagina('sobre'), links: urlPagina('links')
  };
  LOJA.whatsapp = desmascararZap(LOJA.whatsapp);   // no JSON o número vem mascarado
  LOJA.site.whatsapp = desmascararZap(LOJA.site.whatsapp);
  if (!LOJA.whatsapp) console.error('WhatsApp da loja ausente ou inválido no JSON (campo "whatsapp" mascarado).');
  /* o link do WhatsApp nas redes nasce do número mascarado; não fica escrito no JSON */
  LOJA.redes = (LOJA.redes || []).filter(r => r.tipo !== 'whatsapp');
  if (LOJA.whatsapp) LOJA.redes.push({ tipo:'whatsapp', rotulo:'WhatsApp da loja', url: wa(`Olá! Vim pela ficha da ${LOJA.nome} e gostaria de conversar.`) });
  SITE = LOJA.site;
  return LOJA;
}

/* =====================================================================
   HORÁRIO DE FUNCIONAMENTO (usa o fuso da loja, não o do aparelho)
   ===================================================================== */
const DIAS = ['dom','seg','ter','qua','qui','sex','sab'];
const DIAS_NOME = ['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
const toMin = t => { const [h, m] = t.split(':'); return +h * 60 + +m; };
function agora() {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: LOJA.fusoHorario, weekday:'short', hour:'2-digit', minute:'2-digit', hour12:false }).formatToParts(new Date());
  const g = t => parts.find(p => p.type === t).value;
  const mapa = { Sun:0, Mon:1, Tue:2, Wed:3, Thu:4, Fri:5, Sat:6 };
  let h = +g('hour'); if (h === 24) h = 0;
  return { dia: mapa[g('weekday')], min: h * 60 + +g('minute') };
}
function status() {
  const { dia, min } = agora(), H = LOJA.horarios || {}, hoje = H[DIAS[dia]];
  if (LOJA.doBanco && !Object.keys(H).length) return { aberta:false, texto: LOJA.horarioTexto || 'Consulte o horário' };
  if (hoje) {
    if (min >= toMin(hoje[0]) && min < toMin(hoje[1])) return { aberta:true, texto:`Aberta agora · fecha às ${hoje[1]}` };
    if (min < toMin(hoje[0])) return { aberta:false, texto:`Fechada · abre hoje às ${hoje[0]}` };
  }
  for (let n = 1; n <= 7; n++) {
    const d = (dia + n) % 7, x = H[DIAS[d]];
    if (x) return { aberta:false, texto:`Fechada · abre ${n === 1 ? 'amanhã' : DIAS_NOME[d].split('-')[0].toLowerCase()} às ${x[0]}` };
  }
  return { aberta:false, texto:'Fechada' };
}

/* "Conhecer os planos": abre o WhatsApp da equipe do site (o número vem mascarado em site.whatsapp) */
const linkPlanos = () => SITE && SITE.whatsapp
  ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(`Olá, equipe *${SITE.nome}*! Sou responsável pela loja *${LOJA.nome}* e quero conhecer os planos.`)}` : '';

/* tela mostrada quando o recurso é só para contas pagantes */
const telaBloqueada = (rotulo, voltarHref, k) => {
  const c = k ? contratoDe(k) : null, venceu = !!(c && c.expirou);
  return `<div class="vazio">
  <div class="cad">${I('lock')}</div><h2>${esc(rotulo)} ${venceu ? 'está temporariamente indisponível' : 'é um recurso para contas pagantes'}</h2>
  <p>${venceu ? `O contrato deste recurso terminou em ${fmtData(c.ate)}. Quando o lojista renovar, ele volta a funcionar.` : 'Esta loja ainda não ativou este recurso.'}</p>
  <a class="btn" href="${esc(voltarHref)}">Voltar para a página da loja</a>
  ${linkPlanos() ? `<a class="btn sec" href="${esc(linkPlanos())}" target="_blank" rel="noopener">Conhecer os planos</a>` : ''}</div>`;
};
