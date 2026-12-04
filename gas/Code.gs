/**
 * GALERIA DO CAJUEIRO — painel de contratação (Google Apps Script)
 *
 * Script VINCULADO a uma planilha do Google (Extensões > Apps Script). A planilha é o "banco de dados".
 * Passo a passo de instalação: gas/LEIA-ME.md
 *
 * Fluxo:
 *  1. O lojista abre o link do appAdm (tem a chave dele) e escolhe recursos + período.
 *  2. comprar  -> calcula o valor AQUI (nunca confia no valor enviado), cria o pedido e a cobrança Pix.
 *  3. pedido   -> o app consulta a cada poucos segundos; o GAS pergunta ao Mercado Pago se o Pix foi pago.
 *  4. pago     -> estende a validade em "Contratos", reescreve dados/contratos.json e envia ao GitHub.
 *  5. rotina() -> a cada 5 min confirma pedidos pendentes (caso o lojista tenha fechado o app) e reenvia publicações que falharam.
 *
 * Os visitantes só leem o GitHub Pages; este script nunca é chamado por eles.
 */

// ===================== CONFIGURAÇÃO (Arquivo > Configurações do projeto > Propriedades do script) =====================
//  SITE_URL              https://lojasdocajueiro.com.br
//  GITHUB_TOKEN          token "fine-grained" só deste repositório, permissão Contents: Read and write
//  GITHUB_REPO           usuario/repositorio
//  GITHUB_BRANCH         main (padrão)
//  PIX_MODO              mercadopago | manual (padrão: manual)
//  MP_ACCESS_TOKEN       (modo mercadopago) access token de PRODUÇÃO
//  PIX_EMAIL_PAGADOR     (modo mercadopago) e-mail usado no campo "payer" das cobranças
//  PIX_CHAVE_MANUAL      (modo manual) sua chave Pix, mostrada ao lojista
//  PIX_VALIDADE_MIN      minutos de validade do Pix (padrão 35; o Mercado Pago exige no mínimo 30)

var ABAS = {
  LOJAS: 'Lojas',
  CONTRATOS: 'Contratos',
  PEDIDOS: 'Pedidos',
  LOG: 'Log'
};
var COLUNAS = {
  Lojas: ['id', 'nome', 'ativo', 'chaveHash'],
  Contratos: ['loja', 'recurso', 'validade'],
  Pedidos: ['pedidoId', 'criadoEm', 'loja', 'recursos', 'meses', 'valor', 'modo', 'pspId', 'status', 'pagoEm', 'publicado', 'pixCopiaCola'],
  Log: ['quando', 'loja', 'acao', 'detalhe']
};
var COLUNAS_TEXTO = { Contratos: ['validade'], Pedidos: ['criadoEm', 'pagoEm', 'pixCopiaCola'], Log: ['quando'] };
// dados/contratos.json (público): { "versaoEsquema": 1, "contratos": { "slug-da-loja": { "recurso": "AAAA-MM-DD" } } }
// A data vale até o fim do dia, horário do RN. O arquivo é sobrescrito a cada publicação: não edite à mão.

// ===================== Utilidades =====================
function prop_(chave, padrao) {
  var v = PropertiesService.getScriptProperties().getProperty(chave);
  return (v === null || v === undefined || v === '') ? padrao : v;
}
function erro_(msg) { var e = new Error(msg); e.publico = true; return e; }
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function fuso_() { return 'America/Fortaleza'; }
function hoje_() { return Utilities.formatDate(new Date(), fuso_(), 'yyyy-MM-dd'); }
function agoraIso_() { return new Date().toISOString(); }
function somarDias_(iso, n) {
  var p = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
}
function normData_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, fuso_(), 'yyyy-MM-dd');
  return String(v || '').slice(0, 10);
}
function paraMs_(v) { return v instanceof Date ? v.getTime() : Date.parse(v); }
function sha256_(texto) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b < 0 ? b + 256 : b).toString(16)).slice(-2); }).join('');
}
function iguais_(a, b) { // comparação em tempo constante
  if (a.length !== b.length) return false;
  var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function novaChave_() { return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8); }
function novoPedidoId_() {
  return 'P' + Utilities.formatDate(new Date(), fuso_(), 'yyMMddHHmmss') + Utilities.getUuid().replace(/-/g, '').slice(0, 4).toUpperCase();
}
function log_(loja, acao, detalhe) {
  try { gravarLinha_(ABAS.LOG, { quando: agoraIso_(), loja: loja || '', acao: acao, detalhe: String(detalhe || '').slice(0, 500) }); } catch (e) {}
}

// ===================== Planilha como banco =====================
function criarAba_(nome) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var s = ss.insertSheet(nome);
  var cols = COLUNAS[nome];
  s.getRange(1, 1, 1, cols.length).setValues([cols]);
  s.setFrozenRows(1);
  (COLUNAS_TEXTO[nome] || []).forEach(function (c) { s.getRange(2, cols.indexOf(c) + 1, 5000, 1).setNumberFormat('@'); });
  return s;
}
function aba_(nome) {
  var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);
  return s || criarAba_(nome);
}
function ler_(nome) {
  var v = aba_(nome).getDataRange().getValues();
  if (v.length < 2) return [];
  var cab = v[0];
  return v.slice(1).map(function (linha, i) {
    var o = { _linha: i + 2 };
    cab.forEach(function (c, j) { o[c] = linha[j]; });
    return o;
  }).filter(function (o) { return COLUNAS[nome].some(function (c) { return o[c] !== '' && o[c] !== undefined; }); });
}
function gravarLinha_(nome, obj, linha) {
  var cols = COLUNAS[nome];
  var arr = cols.map(function (c) { return obj[c] === undefined ? '' : obj[c]; });
  if (linha) aba_(nome).getRange(linha, 1, 1, cols.length).setValues([arr]);
  else aba_(nome).appendRow(arr);
}
/** Cria as abas. Rode uma vez. */
function configurarPlanilha() {
  Object.keys(COLUNAS).forEach(function (n) { aba_(n); });
}

// ===================== Dados do site (planos e configuração) =====================
function lerArquivoSite_(caminho) {
  var base = prop_('SITE_URL');
  if (!base) throw new Error('SITE_URL não configurada');
  var cache = CacheService.getScriptCache();
  var chave = 'site_' + caminho;
  var guardado = cache.get(chave);
  if (guardado) return guardado;
  var r = UrlFetchApp.fetch(base.replace(/\/+$/, '') + '/' + caminho + '?t=' + Date.now(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Não consegui ler ' + caminho + ' (' + r.getResponseCode() + ')');
  var texto = r.getContentText();
  try { cache.put(chave, texto, 300); } catch (e) {}
  return texto;
}
/** Os arquivos de dados do site são JSON puro (dados/*.json): lidos com JSON.parse, sem executar nada. */
function lerJsonSite_(caminho) {
  try { return JSON.parse(lerArquivoSite_(caminho)); }
  catch (e) { throw new Error(caminho + ' inválido: ' + e.message); }
}
function carregarPlanos_() {
  var p = lerJsonSite_('dados/planos.json');
  if (!p || !p.recursos) throw new Error('planos.json inválido');
  return p;
}
function carregarConfig_() {
  var c = lerJsonSite_('dados/config.json') || {};
  c.periodos = (c.periodos && c.periodos.length) ? c.periodos : [{ meses: 1, desconto: 0 }];
  return c;
}

// ===================== Autenticação do lojista =====================
function autenticar_(chave) {
  if (!chave || String(chave).length < 20) throw erro_('Acesso negado. Abra o link que você recebeu pelo WhatsApp.');
  var h = sha256_(String(chave));
  var lojas = ler_(ABAS.LOJAS);
  for (var i = 0; i < lojas.length; i++) {
    var l = lojas[i];
    if (String(l.ativo).toUpperCase() === 'SIM' && l.chaveHash && iguais_(String(l.chaveHash), h)) return { id: String(l.id), nome: String(l.nome), _linha: l._linha };
  }
  throw erro_('Acesso negado. Abra o link que você recebeu pelo WhatsApp.');
}
function limitar_(loja, acao, max) {
  var cache = CacheService.getScriptCache();
  var k = 'rl_' + acao + '_' + loja.id;
  var n = Number(cache.get(k) || 0);
  if (n >= max) throw erro_('Muitas tentativas. Aguarde alguns minutos e tente de novo.');
  cache.put(k, String(n + 1), 3600);
}

// ===================== Contratos =====================
function contratosDaLoja_(lojaId) {
  var m = {};
  ler_(ABAS.CONTRATOS).forEach(function (c) { if (String(c.loja) === lojaId) m[c.recurso] = normData_(c.validade); });
  return m;
}
function estenderContrato_(lojaId, recurso, dias) {
  var linhas = ler_(ABAS.CONTRATOS), hoje = hoje_(), achado = null;
  linhas.forEach(function (c) { if (String(c.loja) === lojaId && String(c.recurso) === recurso) achado = c; });
  var atual = achado ? normData_(achado.validade) : '';
  var inicio = (atual && atual >= hoje) ? atual : hoje;
  var nova = somarDias_(inicio, dias);
  gravarLinha_(ABAS.CONTRATOS, { loja: lojaId, recurso: recurso, validade: nova }, achado ? achado._linha : null);
  return nova;
}

/** Valor e validação — sempre calculados no servidor, a partir dos planos publicados no site. */
function calcular_(lojaId, ids, meses, planos, config) {
  ids = (ids || []).filter(function (x, i, a) { return a.indexOf(x) === i; });
  if (!ids.length) throw erro_('Escolha ao menos um recurso.');
  var periodo = null;
  config.periodos.forEach(function (p) { if (Number(p.meses) === Number(meses)) periodo = p; });
  if (!periodo) throw erro_('Período inválido.');
  var ativos = contratosDaLoja_(lojaId), hoje = hoje_(), bruto = 0;
  ids.forEach(function (id) {
    var def = planos.recursos[id];
    if (!def) throw erro_('Recurso desconhecido: ' + id);
    if (def.gratuito) throw erro_('O recurso "' + def.nome + '" é gratuito.');
    if (!(Number(def.preco) > 0)) throw erro_('O recurso "' + def.nome + '" ainda não tem preço definido.');
    (def.requer || []).forEach(function (r) {
      var ok = ids.indexOf(r) >= 0 || (ativos[r] && ativos[r] >= hoje) || (planos.recursos[r] && planos.recursos[r].gratuito);
      if (!ok) throw erro_('Para contratar "' + def.nome + '", inclua também "' + planos.recursos[r].nome + '".');
    });
    bruto += Number(def.preco) * Number(meses);
  });
  var valor = Math.round(bruto * (1 - Number(periodo.desconto || 0)) * 100) / 100;
  return { ids: ids, meses: Number(meses), valor: valor };
}

// ===================== Publicação no GitHub =====================
function gerarArquivoContratos_() {
  var hoje = hoje_(), mapa = {}, lojasOk = {};
  ler_(ABAS.LOJAS).forEach(function (l) { lojasOk[String(l.id)] = true; });
  ler_(ABAS.CONTRATOS).forEach(function (c) {
    var v = normData_(c.validade), l = String(c.loja);
    if (v >= hoje && lojasOk[l]) { (mapa[l] = mapa[l] || {})[String(c.recurso)] = v; } // só os vigentes: o arquivo é público
  });
  var ordenado = {};
  Object.keys(mapa).sort().forEach(function (l) { ordenado[l] = {}; Object.keys(mapa[l]).sort().forEach(function (r) { ordenado[l][r] = mapa[l][r]; }); });
  var texto = JSON.stringify({ versaoEsquema: 1, contratos: ordenado }, null, 2) + '\n';
  JSON.parse(texto); // garante que o arquivo é JSON válido antes de enviar
  return texto;
}
function githubPut_(caminho, conteudo, mensagem) {
  var repo = prop_('GITHUB_REPO'), token = prop_('GITHUB_TOKEN'), ramo = prop_('GITHUB_BRANCH', 'main');
  if (!repo || !token) throw new Error('GITHUB_REPO/GITHUB_TOKEN não configurados');
  var url = 'https://api.github.com/repos/' + repo + '/contents/' + caminho;
  var h = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'galeria-cajueiro-gas' };
  var atual = UrlFetchApp.fetch(url + '?ref=' + encodeURIComponent(ramo), { headers: h, muteHttpExceptions: true });
  var sha;
  if (atual.getResponseCode() === 200) {
    var j = JSON.parse(atual.getContentText());
    var antigo = Utilities.newBlob(Utilities.base64Decode(String(j.content).replace(/\n/g, ''))).getDataAsString();
    if (antigo === conteudo) return 'sem-mudanca';
    sha = j.sha;
  } else if (atual.getResponseCode() !== 404) {
    throw new Error('GitHub (leitura) respondeu ' + atual.getResponseCode());
  }
  var corpo = { message: mensagem, content: Utilities.base64Encode(conteudo, Utilities.Charset.UTF_8), branch: ramo };
  if (sha) corpo.sha = sha;
  var r = UrlFetchApp.fetch(url, { method: 'put', contentType: 'application/json', headers: h, payload: JSON.stringify(corpo), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200 && r.getResponseCode() !== 201) throw new Error('GitHub (gravação) respondeu ' + r.getResponseCode());
  return 'publicado';
}
/** Sem trava: quem chama já deve estar com a trava do script. */
function publicarSemTrava_(motivo) {
  var caminho = prop_('GITHUB_CONTRATOS_PATH', 'dados/contratos.json');
  var res = githubPut_(caminho, gerarArquivoContratos_(), 'Contratos: ' + (motivo || 'atualização'));
  PropertiesService.getScriptProperties().deleteProperty('PUBLICAR_PENDENTE');
  PropertiesService.getScriptProperties().setProperty('ULTIMA_PUBLICACAO_DIA', hoje_());
  return res;
}
function publicarContratosAgora() {
  var trava = LockService.getScriptLock(); trava.waitLock(30000);
  try { var r = publicarSemTrava_('publicação manual'); log_('', 'publicar', r); return r; } finally { trava.releaseLock(); }
}

// ===================== Pix =====================
function criarCobrancaPix_(pedidoId, lojaNome, valor, ids) {
  var modo = prop_('PIX_MODO', 'manual');
  if (modo === 'mercadopago') {
    var minutos = Number(prop_('PIX_VALIDADE_MIN', 35));
    var exp = Utilities.formatDate(new Date(Date.now() + minutos * 60000), fuso_(), "yyyy-MM-dd'T'HH:mm:ss.SSSXXX");
    var r = UrlFetchApp.fetch('https://api.mercadopago.com/v1/payments', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + prop_('MP_ACCESS_TOKEN', ''), 'X-Idempotency-Key': pedidoId },
      payload: JSON.stringify({
        transaction_amount: valor,
        description: ('Galeria do Cajueiro - ' + lojaNome + ' - ' + ids.join(', ')).slice(0, 250),
        payment_method_id: 'pix',
        payer: { email: prop_('PIX_EMAIL_PAGADOR', 'pagamentos@exemplo.com') },
        external_reference: pedidoId,
        date_of_expiration: exp
      })
    });
    var j = JSON.parse(r.getContentText() || '{}');
    if (r.getResponseCode() !== 201 || !j.point_of_interaction) throw new Error('Mercado Pago respondeu ' + r.getResponseCode() + ': ' + String(r.getContentText()).slice(0, 300));
    var td = j.point_of_interaction.transaction_data;
    return { modo: 'mercadopago', pspId: String(j.id), copiaCola: td.qr_code, qr: td.qr_code_base64 };
  }
  var chave = prop_('PIX_CHAVE_MANUAL', '');
  if (!chave) throw new Error('PIX_CHAVE_MANUAL não configurada');
  return { modo: 'manual', pspId: '', copiaCola: chave, qr: '' };
}
/** Pergunta ao Mercado Pago. Só confirma se: aprovado + valor igual + referência igual ao pedido. */
function verificarPagamento_(p) {
  if (p.modo !== 'mercadopago' || !p.pspId) return p.status;
  var r = UrlFetchApp.fetch('https://api.mercadopago.com/v1/payments/' + encodeURIComponent(p.pspId), {
    headers: { Authorization: 'Bearer ' + prop_('MP_ACCESS_TOKEN', '') }, muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) return p.status;
  var j = JSON.parse(r.getContentText());
  if (j.status === 'approved') {
    if (String(j.external_reference) !== String(p.pedidoId) || Math.abs(Number(j.transaction_amount) - Number(p.valor)) > 0.001) {
      log_(p.loja, 'pagamento_divergente', p.pedidoId + ' mp=' + j.transaction_amount + ' pedido=' + p.valor);
      return p.status;
    }
    return confirmarPedido_(p.pedidoId, 'mercadopago');
  }
  if (['cancelled', 'rejected', 'expired'].indexOf(j.status) >= 0) { marcarStatus_(p.pedidoId, 'expirado'); return 'expirado'; }
  if (Date.now() - paraMs_(p.criadoEm) > 3 * 3600 * 1000) { marcarStatus_(p.pedidoId, 'expirado'); return 'expirado'; }
  return p.status;
}
function buscarPedido_(id) {
  var achado = null;
  ler_(ABAS.PEDIDOS).forEach(function (p) { if (String(p.pedidoId) === String(id)) achado = p; });
  return achado;
}
function marcarStatus_(id, status) {
  var p = buscarPedido_(id); if (!p) return;
  p.status = status; gravarLinha_(ABAS.PEDIDOS, p, p._linha);
}
/** Idempotente: confirmar duas vezes o mesmo pedido não estende a validade duas vezes. */
function confirmarPedido_(pedidoId, origem) {
  var trava = LockService.getScriptLock(); trava.waitLock(30000);
  try {
    var p = buscarPedido_(pedidoId);
    if (!p) throw erro_('Pedido não encontrado.');
    if (p.status === 'pago' || p.status === 'publicado') { if (p.status === 'pago') tentarPublicar_(p); return buscarPedido_(pedidoId).status; }
    if (p.status === 'expirado' && origem !== 'manual') return 'expirado';
    var dias = [], planos = carregarPlanos_();
    String(p.recursos).split(',').forEach(function (id) {
      var def = planos.recursos[id]; if (!def) return;
      var nova = estenderContrato_(String(p.loja), id, Number(def.dias || 30) * Number(p.meses));
      dias.push(id + '=' + nova);
    });
    p.status = 'pago'; p.pagoEm = agoraIso_(); p.publicado = 'NAO';
    gravarLinha_(ABAS.PEDIDOS, p, p._linha);
    log_(String(p.loja), 'pago_' + origem, pedidoId + ' ' + dias.join(' '));
    tentarPublicar_(p);
    return buscarPedido_(pedidoId).status;
  } finally { trava.releaseLock(); }
}
function tentarPublicar_(p) {
  try {
    publicarSemTrava_('pedido ' + p.pedidoId + ' (' + p.loja + ')');
    var atual = buscarPedido_(p.pedidoId); atual.status = 'publicado'; atual.publicado = 'SIM';
    gravarLinha_(ABAS.PEDIDOS, atual, atual._linha);
  } catch (e) {
    PropertiesService.getScriptProperties().setProperty('PUBLICAR_PENDENTE', '1');
    log_(String(p.loja), 'publicar_falhou', e.message);
  }
}

// ===================== Ações do appAdm =====================
function expiraEm_(p) { return new Date(paraMs_(p.criadoEm) + Number(prop_('PIX_VALIDADE_MIN', 35)) * 60000).toISOString(); }
function visaoPedido_(p) {
  var qr = CacheService.getScriptCache().get('qr_' + p.pedidoId) || '';
  return { id: String(p.pedidoId), status: String(p.status), valor: Number(p.valor), meses: Number(p.meses), recursos: String(p.recursos).split(','),
           modo: String(p.modo), copiaCola: String(p.pixCopiaCola || ''), qr: qr, expiraEm: p.modo === 'mercadopago' ? expiraEm_(p) : '' };
}
function acaoStatus_(loja) {
  var planos = carregarPlanos_(), config = carregarConfig_(), ativos = contratosDaLoja_(loja.id), hoje = hoje_();
  var recursos = Object.keys(planos.recursos).map(function (id) {
    var d = planos.recursos[id];
    return { id: id, nome: d.nome, secao: d.secao, gratuito: !!d.gratuito, descricao: d.descricao || '', preco: d.gratuito ? 0 : Number(d.preco || 0),
             dias: Number(d.dias || 30), requer: d.requer || [], validade: ativos[id] || null, ativo: d.gratuito ? true : !!(ativos[id] && ativos[id] >= hoje) };
  });
  var aberto = null;
  ler_(ABAS.PEDIDOS).forEach(function (p) { if (String(p.loja) === loja.id && ['pendente', 'aguardando_confirmacao', 'pago'].indexOf(String(p.status)) >= 0) aberto = p; });
  return { ok: true, loja: { id: loja.id, nome: loja.nome }, hoje: hoje, secoes: planos.secoes || [], recursos: recursos, periodos: config.periodos,
           pedidoAberto: aberto ? { id: String(aberto.pedidoId), status: String(aberto.status) } : null };
}
function acaoComprar_(loja, corpo) {
  limitar_(loja, 'comprar', 10);
  var calc = calcular_(loja.id, corpo.recursos, corpo.meses, carregarPlanos_(), carregarConfig_());
  var pedidoId = novoPedidoId_();
  var p = { pedidoId: pedidoId, criadoEm: agoraIso_(), loja: loja.id, recursos: calc.ids.join(','), meses: calc.meses, valor: calc.valor, modo: prop_('PIX_MODO', 'manual'), pspId: '', status: 'criando', pagoEm: '', publicado: '', pixCopiaCola: '' };
  gravarLinha_(ABAS.PEDIDOS, p);
  try {
    var c = criarCobrancaPix_(pedidoId, loja.nome, calc.valor, calc.ids);
    var linha = buscarPedido_(pedidoId);
    linha.modo = c.modo; linha.pspId = c.pspId; linha.pixCopiaCola = c.copiaCola; linha.status = c.modo === 'manual' ? 'aguardando_confirmacao' : 'pendente';
    gravarLinha_(ABAS.PEDIDOS, linha, linha._linha);
    if (c.qr) { try { CacheService.getScriptCache().put('qr_' + pedidoId, c.qr, 3600); } catch (e) {} }
    log_(loja.id, 'pedido', pedidoId + ' ' + calc.ids.join(',') + ' x' + calc.meses + ' R$' + calc.valor);
    return { ok: true, pedido: visaoPedido_(buscarPedido_(pedidoId)) };
  } catch (e) {
    marcarStatus_(pedidoId, 'erro'); log_(loja.id, 'pix_erro', e.message);
    throw erro_('Não foi possível gerar o Pix agora. Tente novamente em instantes.');
  }
}
function acaoPedido_(loja, corpo) {
  var p = buscarPedido_(corpo.id);
  if (!p || String(p.loja) !== loja.id) throw erro_('Pedido não encontrado.');
  if (p.status === 'pendente') verificarPagamento_(p);
  else if (p.status === 'pago') confirmarPedido_(p.pedidoId, 'retentativa');
  return { ok: true, pedido: visaoPedido_(buscarPedido_(corpo.id)) };
}

/** Ponto de entrada do appAdm: POST com corpo JSON (enviado como text/plain para evitar pré-verificação CORS). */
function doPost(e) {
  var loja = null;
  try {
    var corpo = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    loja = autenticar_(corpo.k);
    if (corpo.acao === 'status') return json_(acaoStatus_(loja));
    if (corpo.acao === 'comprar') return json_(acaoComprar_(loja, corpo));
    if (corpo.acao === 'pedido') return json_(acaoPedido_(loja, corpo));
    throw erro_('Ação inválida.');
  } catch (err) {
    if (!err.publico) log_(loja ? loja.id : '', 'erro_interno', err.message);
    return json_({ ok: false, erro: err.publico ? err.message : 'Erro interno. Tente novamente em instantes.' });
  }
}
function doGet() { return json_({ ok: true, servico: 'galeria-cajueiro' }); }

// ===================== Rotina (gatilho de 5 minutos) =====================
function rotina() {
  ler_(ABAS.PEDIDOS).forEach(function (p) {
    if (String(p.status) === 'pendente' && Date.now() - paraMs_(p.criadoEm) < 3 * 3600 * 1000) {
      try { verificarPagamento_(p); } catch (e) { log_(String(p.loja), 'rotina_erro', e.message); }
    } else if (String(p.status) === 'pago') { try { confirmarPedido_(p.pedidoId, 'rotina'); } catch (e) {} }
  });
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('PUBLICAR_PENDENTE') === '1' || props.getProperty('ULTIMA_PUBLICACAO_DIA') !== hoje_()) { // 1x por dia também remove contratos vencidos do arquivo público
    var trava = LockService.getScriptLock(); trava.waitLock(30000);
    try { publicarSemTrava_('rotina'); } catch (e) { props.setProperty('PUBLICAR_PENDENTE', '1'); log_('', 'rotina_publicar_falhou', e.message); } finally { trava.releaseLock(); }
  }
}
/** Rode uma vez para criar o gatilho de 5 minutos. */
function instalarGatilho() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'rotina') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('rotina').timeBased().everyMinutes(5).create();
}

// ===================== Menu da planilha (uso do administrador) =====================
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Cajueiro')
    .addItem('Sincronizar lojas do site', 'sincronizarLojas')
    .addItem('Gerar links de acesso (lojas sem chave)', 'gerarLinksFaltantes')
    .addItem('Novo link de acesso (loja da linha selecionada)', 'novoLinkDaLinha')
    .addSeparator()
    .addItem('Confirmar pedido da linha selecionada (pago por fora)', 'confirmarPedidoSelecionado')
    .addItem('Conceder recurso (cortesia/teste)', 'concederRecurso')
    .addItem('Publicar contratos agora', 'publicarContratosAgora')
    .addToUi();
}
/** Lê dados/estabelecimentos.json e cada loja do site e inclui na aba Lojas as que faltam. A coluna "id" da planilha é o slug da loja. */
function sincronizarLojas() {
  var indice = lerJsonSite_('dados/estabelecimentos.json');
  var existentes = {}; ler_(ABAS.LOJAS).forEach(function (l) { existentes[String(l.id)] = true; });
  (indice.lojas || []).forEach(function (id) {
    if (existentes[id]) return;
    var nome = id;
    try { var lj = lerJsonSite_('dados/lojas/' + id + '.json'); if (lj && lj.nome) nome = lj.nome; } catch (e) {}
    gravarLinha_(ABAS.LOJAS, { id: id, nome: nome, ativo: 'SIM', chaveHash: '' });
  });
}
function linkDeAcesso_(chave) { return prop_('SITE_URL', '').replace(/\/+$/, '') + '/adm/#k=' + chave; }
function gerarLinksFaltantes() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var s = ss.getSheetByName('Links (apague depois)') || ss.insertSheet('Links (apague depois)');
  s.clear(); s.getRange(1, 1, 1, 3).setValues([['loja', 'nome', 'link para enviar por WhatsApp']]);
  ler_(ABAS.LOJAS).forEach(function (l) {
    if (l.chaveHash || String(l.ativo).toUpperCase() !== 'SIM') return;
    var chave = novaChave_(); l.chaveHash = sha256_(chave); gravarLinha_(ABAS.LOJAS, l, l._linha);
    s.appendRow([l.id, l.nome, linkDeAcesso_(chave)]);
  });
}
function novoLinkDaLinha() {
  var ui = SpreadsheetApp.getUi(), linha = SpreadsheetApp.getActiveSheet().getActiveCell().getRow();
  var loja = null; ler_(ABAS.LOJAS).forEach(function (l) { if (l._linha === linha) loja = l; });
  if (!loja) { ui.alert('Selecione uma linha da aba Lojas.'); return; }
  var chave = novaChave_(); loja.chaveHash = sha256_(chave); gravarLinha_(ABAS.LOJAS, loja, loja._linha);
  ui.alert('Link de ' + loja.nome + ' (o anterior deixou de funcionar):\n\n' + linkDeAcesso_(chave));
}
function confirmarPedidoSelecionado() {
  var ui = SpreadsheetApp.getUi(), linha = SpreadsheetApp.getActiveSheet().getActiveCell().getRow(), alvo = null;
  ler_(ABAS.PEDIDOS).forEach(function (p) { if (p._linha === linha) alvo = p; });
  if (!alvo) { ui.alert('Selecione a linha de um pedido na aba Pedidos.'); return; }
  ui.alert('Pedido ' + alvo.pedidoId + ': ' + confirmarPedido_(String(alvo.pedidoId), 'manual'));
}
function concederRecurso() {
  var ui = SpreadsheetApp.getUi();
  var l = ui.prompt('Id da loja (ex.: mm-artesanato)'); if (l.getSelectedButton() !== ui.Button.OK) return;
  var r = ui.prompt('Id do recurso (ex.: radio)'); if (r.getSelectedButton() !== ui.Button.OK) return;
  var d = ui.prompt('Quantos dias?'); if (d.getSelectedButton() !== ui.Button.OK) return;
  var planos = carregarPlanos_(), loja = l.getResponseText().trim(), rec = r.getResponseText().trim(), dias = Number(d.getResponseText());
  if (!planos.recursos[rec] || planos.recursos[rec].gratuito || !(dias > 0)) { ui.alert('Recurso ou dias inválidos.'); return; }
  var trava = LockService.getScriptLock(); trava.waitLock(30000);
  try { var nova = estenderContrato_(loja, rec, dias); publicarSemTrava_('cortesia ' + loja + '/' + rec); log_(loja, 'cortesia', rec + ' ate ' + nova); ui.alert('Liberado até ' + nova); } finally { trava.releaseLock(); }
}
