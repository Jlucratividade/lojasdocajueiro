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
const LIMITE_CATALOGO_SEM_CONTRATO = 5;   // itens do catálogo no plano grátis (igual ao texto do cadastro.html)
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
