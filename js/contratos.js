/* =====================================================================
   contratos.js · quais recursos da loja estão contratados e ATÉ QUANDO

   Cada loja tem, no seu loja.json, um bloco "contratos":

     "contratos": {
       "bot":      { "ate": "2027-06-30" },
       "webradio": { "ate": "2027-03-31", "ref": "PIX-9F3A21", "atualizadoEm": "2026-12-15" }
     }

   REGRAS (só isto vale; nada mais precisa ser editado para renovar):
   • O ÚNICO campo que o código lê é  "ate"  (data AAAA-MM-DD, formato ISO).
     O recurso funciona até o FIM desse dia (fuso horário da loja).
   • Recurso que exige contrato mas não aparece em "contratos", ou com "ate"
     vencido/inválido, fica bloqueado (ou limitado, no caso do catálogo).
   • RESTABELECER um recurso = colocar uma data futura em  contratos.<recurso>.ate.
     Não é preciso mexer em mais nenhum campo.
   • "ref" (comprovante/ID do Pix, nº do pedido) e "atualizadoEm" são livres:
     servem só para auditoria; o site não os usa. Pode acrescentar outros.
   • Recurso que NÃO está na lista de recursos pagos é sempre liberado.
     A lista é a de RECURSOS abaixo; uma loja pode ter a sua própria em
     "recursosPagos": [...] no loja.json (opcional).

   Este arquivo é carregado ANTES de comum.js (e da página inicial da loja),
   por isso não depende deles: só usa LOJA quando as funções são chamadas.
   ===================================================================== */

/* Recursos que exigem contrato. Uma linha por recurso (a ferramenta
   ferramentas/contratos.py lê esta lista). limitado:true = sem contrato o
   recurso não some, fica reduzido (catálogo mostra só os primeiros itens). */
const RECURSOS = {
  catalogo:    { rotulo:'Catálogo completo', limitado:true },
  loja:        { rotulo:'Loja virtual' },
  carrinho:    { rotulo:'Carrinho' },
  bot:         { rotulo:'Atendente virtual' },
  webradio:    { rotulo:'Webrádio' },
  agendamento: { rotulo:'Agendamento' },
  video:       { rotulo:'Vídeo' },
  regiao:      { rotulo:'Região de entrega' },
  destaque:    { rotulo:'Destaque na página inicial' },
  proximidade: { rotulo:'Selo: junto ao Cajueiro' },
  enderecoVerificado: { rotulo:'Selo: endereço verificado' }   // a loja só aparece em "Lojas Destaques" da home com este contrato vigente
};
const LIMITE_CATALOGO_SEM_CONTRATO = 3;   // itens do catálogo no plano grátis (igual ao texto do cadastro.html)
const DIAS_AVISO_VENCIMENTO = 7;          // "vence em breve" a partir de quantos dias

/* Pré-visualização para testes: ?plano=pago libera tudo e ?plano=gratis bloqueia tudo.
   SÓ funciona em localhost / arquivo local; no site publicado o parâmetro é ignorado
   (senão qualquer visitante liberaria os recursos pagos pela URL). */
function previaPlano() {
  if (!['localhost', '127.0.0.1', ''].includes(location.hostname)) return '';
  const q = new URLSearchParams(location.search).get('plano');
  return q === 'pago' || q === 'gratis' ? q : '';
}

const recursosPagosDe = loja => Array.isArray(loja.recursosPagos) ? loja.recursosPagos : Object.keys(RECURSOS);
const recursosPagosDaLoja = () => recursosPagosDe(LOJA);

/* data de hoje (AAAA-MM-DD) no fuso da loja, não no do aparelho */
function hojeNaLoja(loja = LOJA) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: loja.fusoHorario || 'America/Recife', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  } catch { return new Date().toISOString().slice(0, 10); }
}
const dataValida = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
  && !isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const fmtData = iso => dataValida(iso) ? iso.split('-').reverse().join('/') : '';
const diasEntre = (de, ate) => Math.round((Date.parse(ate + 'T00:00:00Z') - Date.parse(de + 'T00:00:00Z')) / 86400000);

/* situação de um recurso. contratoEm(loja, k) serve para qualquer loja (a página inicial da galeria
   usa para olhar o loja.json de cada uma); contratoDe(k) é o atalho para a loja da página aberta. */
function contratoEm(loja, k) {
  const exige = recursosPagosDe(loja).includes(k);
  const c = loja.contratos && loja.contratos[k];
  const ate = c && dataValida(c.ate) ? c.ate : '';
  if (c && !ate) console.warn(`contratos.${k}.ate inválido (use AAAA-MM-DD):`, c.ate);
  const dias = ate ? diasEntre(hojeNaLoja(loja), ate) : null;          // dias que faltam (0 = vence hoje)
  const vigente = !!ate && dias >= 0;
  return { k, rotulo: (RECURSOS[k] || {}).rotulo || k, exige, ate, dias, vigente,
           expirou: !!ate && dias < 0, venceEmBreve: vigente && dias <= DIAS_AVISO_VENCIMENTO };
}
const contratoDe = k => contratoEm(LOJA, k);

function recursoAtivo(k) {
  const p = previaPlano();
  if (p === 'pago') return true;
  if (!recursosPagosDaLoja().includes(k)) return true;
  if (p === 'gratis') return false;
  return contratoDe(k).vigente;
}

/* Destaque na home: SEMPRE exige contrato vigente (mesmo que a loja tenha "recursosPagos" próprio).
   Sem "contratos.destaque.ate" válido e futuro, a loja não aparece em "Lojas Destaques". */
const destaqueVigente = loja => contratoEm(loja, 'destaque').vigente;

/* SELOS (também contratados, com data): aparecem na lista da home e na página da loja só enquanto vigentes.
   Como o destaque, sempre exigem contrato.
     proximidade        → "Junto ao Cajueiro": a loja fica colada no Maior Cajueiro do Mundo
     enderecoVerificado → "Endereço verificado": a equipe conferiu o endereço; "ate" é até quando vale a conferência */
const SELOS = [
  { k:'proximidade', texto:'Junto ao Cajueiro', cls:'prox',
    icone:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>' },
  { k:'enderecoVerificado', texto:'Endereço verificado', cls:'ver',
    icone:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>' }
];
const selosDe = loja => SELOS.filter(x => contratoEm(loja, x.k).vigente);
const selosHtml = loja => selosDe(loja).map(x => `<span class="selo ${x.cls}" title="${x.texto} · vale até ${fmtData(contratoEm(loja, x.k).ate)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${x.icone}</svg>${x.texto}</span>`).join('');

/* Versão COMPACTA para a lista da home (parecida com a do WhatsApp): só ícones, numa linha só.
   O texto fica em title (computador) e aria-label (leitor de tela). Inclui o catálogo, quando contratado. */
const ICONE_CATALOGO = '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>';
const seloIcone = (cls, texto, icone) => `<span class="selo ic ${cls}" role="img" aria-label="${texto}" title="${texto}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icone}</svg></span>`;
const selosIcones = (loja, comCatalogo) =>
  (comCatalogo ? seloIcone('cat', 'Catálogo disponível', ICONE_CATALOGO) : '') +
  selosDe(loja).map(x => seloIcone(x.cls, `${x.texto} · vale até ${fmtData(contratoEm(loja, x.k).ate)}`, x.icone)).join('');

/* TODOS os ícones da página da loja (os mesmos de INFO e PAGINAS em paginas/index.html), para a lista da home.
   Só aparecem os recursos liberados: os que exigem contrato e estão sem contrato vigente ficam de fora. */
const ICONES_LOJA = [
  { k:'mensagem', l:'Atendimento', p:'<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/>' },
  { k:'localizacao', l:'Endereço', p:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>' },
  { k:'rota', l:'Como chegar', p:'<polygon points="3 11 22 2 13 21 11 13 3 11"/>' },
  { k:'horarios', l:'Horários', p:'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>' },
  { k:'agendamento', l:'Agendar', p:'<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>' },
  { k:'especialidades', l:'Especialidades', p:'<polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.8 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/>' },
  { k:'produtos', l:'Produtos', p:'<path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z"/><polyline points="3.3 7 12 12 20.7 7"/><line x1="12" y1="22" x2="12" y2="12"/>' },
  { k:'descricao', l:'Descrição', p:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>' },
  { k:'video', l:'Vídeo', p:'<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/>' },
  { k:'regiao', l:'Entregas', p:'<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>' },
  { k:'compartilhar', l:'Compartilhar', p:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/>' },
  { k:'redes', l:'Redes sociais', p:'<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z"/>' },
  { k:'loja', l:'Loja', p:'<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>' },
  { k:'carrinho', l:'Carrinho', p:'<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>' },
  { k:'catalogo', l:'Catálogo', p:'<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>' },
  { k:'bot', l:'Atendente', p:'<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><line x1="8" y1="16" x2="8.01" y2="16"/><line x1="16" y1="16" x2="16.01" y2="16"/>' },
  { k:'webradio', l:'Webrádio', p:'<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.5m-8.5-.1a6 6 0 0 1 0-8.5m11.3-2.8a10 10 0 0 1 0 14.1m-14.1 0a10 10 0 0 1 0-14.1"/>' },
  { k:'sobre', l:'Nossa história', p:'<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>' }
];
const bloqueadoEm = (loja, k) => {                       // mesma regra de recursoAtivo/bloqueado, para qualquer loja
  if ((RECURSOS[k] || {}).limitado) return false;       // catálogo: nunca tranca, só reduz
  const p = previaPlano();
  if (p === 'pago') return false;
  if (!recursosPagosDe(loja).includes(k)) return false;
  if (p === 'gratis') return true;
  return !contratoEm(loja, k).vigente;
};
const iconesLoja = loja => ICONES_LOJA.filter(x => !bloqueadoEm(loja, x.k)).map(x =>
  `<span class="fic" role="img" aria-label="${x.l}" title="${x.l}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${x.p}</svg></span>`).join('');

/* bloqueado: a página/botão fica trancado. Recursos "limitados" (catálogo) nunca trancam: só reduzem. */
const bloqueado = k => !recursoAtivo(k) && !(RECURSOS[k] || {}).limitado;

/* texto curto para listas: "Ativo até 30/06/2027", "Vence em 3 dias (18/12/2026)", ... */
function situacaoTexto(k) {
  const c = contratoDe(k);
  if (!c.exige) return { cls:'ok', texto:'Incluído' };
  if (c.vigente) return c.venceEmBreve
    ? { cls:'av', texto: c.dias === 0 ? `Vence hoje (${fmtData(c.ate)})` : `Vence em ${c.dias} ${c.dias === 1 ? 'dia' : 'dias'} (${fmtData(c.ate)})` }
    : { cls:'ok', texto:`Ativo até ${fmtData(c.ate)}` };
  if (c.expirou) return { cls:'ex', texto:`Vencido em ${fmtData(c.ate)}` };
  return { cls:'nc', texto:'Não contratado' };
}

/* aceita o ID do vídeo ou o link inteiro (Shorts, youtu.be, watch?v=, embed) e devolve só o ID */
const idYoutube = v => (String(v || '').trim().match(/(?:youtu\.be\/|shorts\/|embed\/|[?&]v=|^)([\w-]{11})(?![\w-])/) || [])[1] || '';
