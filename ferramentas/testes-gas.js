#!/usr/bin/env node
/* Testa gas/Code.gs com os serviços do Google, o Mercado Pago e o GitHub SIMULADOS (nada real é chamado).
   Uso, na raiz do projeto:  node ferramentas/testes-gas.js */
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');

// ---------- simulação dos serviços do Google ----------
const planilha = {};   // nome da aba -> matriz de linhas
const props = { SITE_URL: 'https://site.test', GITHUB_TOKEN: 'tok', GITHUB_REPO: 'dono/repo', PIX_MODO: 'mercadopago', MP_ACCESS_TOKEN: 'mp', PIX_EMAIL_PAGADOR: 'a@b.com', PIX_CHAVE_MANUAL: 'chave-pix-manual' };
const cacheMem = {};
const repo = { contratos: null, sha: 0, falhar: false, commits: 0 };
const mp = { pagamentos: {}, proximo: 1000, valorAprovado: null, status: 'pending' };
const fetches = [];

function resp(code, corpo) { return { getResponseCode: () => code, getContentText: () => typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }; }
const fuso = d => new Date(d.getTime() - 3 * 3600 * 1000); // America/Fortaleza = UTC-3
const p2 = n => String(n).padStart(2, '0');

const Utilities = {
  DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
  computeDigest: (alg, txt) => Array.from(crypto.createHash('sha256').update(txt, 'utf8').digest()).map(b => b > 127 ? b - 256 : b),
  getUuid: () => crypto.randomUUID(),
  formatDate(d, tz, fmt) {
    const l = fuso(d), Y = l.getUTCFullYear(), M = p2(l.getUTCMonth() + 1), D = p2(l.getUTCDate()), h = p2(l.getUTCHours()), m = p2(l.getUTCMinutes()), s = p2(l.getUTCSeconds());
    if (fmt === 'yyyy-MM-dd') return `${Y}-${M}-${D}`;
    if (fmt === 'yyMMddHHmmss') return `${String(Y).slice(2)}${M}${D}${h}${m}${s}`;
    if (fmt.includes('XXX')) return `${Y}-${M}-${D}T${h}:${m}:${s}.${String(l.getUTCMilliseconds()).padStart(3, '0')}-03:00`;
    throw new Error('formato não simulado: ' + fmt);
  },
  base64Encode: (s) => Buffer.from(s, 'utf8').toString('base64'),
  base64Decode: (s) => Buffer.from(s, 'base64'),
  newBlob: (bytes) => ({ getDataAsString: () => Buffer.from(bytes).toString('utf8') })
};
function fazAba(nome) {
  planilha[nome] = planilha[nome] || [];
  const rows = planilha[nome];
  const aba = {
    setFrozenRows() {}, clear() { rows.length = 0; },
    appendRow(a) { rows.push([...a]); },
    getDataRange: () => ({ getValues: () => rows.map(r => [...r]) }),
    getRange: (r, c, nr, nc) => ({
      setNumberFormat() {},
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (rows[r - 1 + i] || [])[c - 1 + j] ?? '')),
      setValues(v) { v.forEach((linha, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; linha.forEach((x, j) => { rows[r - 1 + i][c - 1 + j] = x; }); }); }
    })
  };
  return aba;
}
const SpreadsheetApp = { getActiveSpreadsheet: () => ({ getSheetByName: n => (n in planilha ? fazAba(n) : null), insertSheet: n => fazAba(n) }) };
const PropertiesService = { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) };
const CacheService = { getScriptCache: () => ({ get: k => cacheMem[k] ?? null, put: (k, v) => { cacheMem[k] = v; } }) };
const LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
const ContentService = { MimeType: { JSON: 'json' }, createTextOutput: t => ({ texto: t, setMimeType() { return this; } }) };
const ScriptApp = { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create() {} }) }) }) };

const arquivosSite = {};
for (const f of ['dados/planos.json', 'dados/config.json', 'dados/estabelecimentos.json', 'dados/lojas/mm-artesanato.json', 'dados/lojas/doces-do-cajueiro.json', 'dados/lojas/cantinho-da-renda.json']) arquivosSite[f] = fs.readFileSync(f, 'utf8');
let siteFora = false;

const UrlFetchApp = {
  fetch(url, o = {}) {
    fetches.push({ url, o });
    const metodo = (o.method || 'get').toLowerCase();
    if (url.startsWith('https://site.test/')) {
      if (siteFora) return resp(500, 'erro');
      const f = url.replace('https://site.test/', '').split('?')[0];
      return arquivosSite[f] ? resp(200, arquivosSite[f]) : resp(404, '');
    }
    if (url.startsWith('https://api.github.com/')) {
      if (metodo === 'get') return repo.contratos === null ? resp(404, {}) : resp(200, { sha: 'sha' + repo.sha, content: Buffer.from(repo.contratos).toString('base64') });
      if (repo.falhar) return resp(500, 'github fora');
      const corpo = JSON.parse(o.payload);
      assert.strictEqual(o.headers.Authorization, 'Bearer tok');
      repo.contratos = Buffer.from(corpo.content, 'base64').toString('utf8'); repo.sha++; repo.commits++;
      return resp(200, {});
    }
    if (url === 'https://api.mercadopago.com/v1/payments' && metodo === 'post') {
      const c = JSON.parse(o.payload); const id = ++mp.proximo;
      assert.strictEqual(c.payment_method_id, 'pix'); assert.ok(o.headers['X-Idempotency-Key']); assert.ok(/-03:00$/.test(c.date_of_expiration));
      mp.pagamentos[id] = { id, status: 'pending', transaction_amount: c.transaction_amount, external_reference: c.external_reference };
      return resp(201, { id, status: 'pending', point_of_interaction: { transaction_data: { qr_code: 'PIX-COPIA-COLA-' + id, qr_code_base64: 'QR64' + id } } });
    }
    if (url.startsWith('https://api.mercadopago.com/v1/payments/')) {
      const p = mp.pagamentos[url.split('/').pop()]; return p ? resp(200, p) : resp(404, {});
    }
    throw new Error('URL não simulada: ' + url);
  }
};

const ctx = vm.createContext({ Utilities, SpreadsheetApp, PropertiesService, CacheService, LockService, ContentService, ScriptApp, UrlFetchApp, console, Date, JSON, Math, Number, String, Object, Array, Error, Intl });
vm.runInContext(fs.readFileSync('gas/Code.gs', 'utf8'), ctx);
const G = n => ctx[n];

// ---------- utilidades de teste ----------
let ok = 0;
function t(nome, fn) { try { fn(); ok++; console.log('  ok  ', nome); } catch (e) { console.log('  FALHOU', nome, '\n       ', e.message); process.exitCode = 1; } }
const chamar = corpo => JSON.parse(G('doPost')({ postData: { contents: JSON.stringify(corpo) } }).texto);
const hoje = () => G('hoje_')();
const maisDias = (iso, n) => G('somarDias_')(iso, n);
const contratosPublicados = () => JSON.parse(repo.contratos).contratos;
const validadeSheet = (loja, rec) => G('ler_')('Contratos').find(c => c.loja === loja && c.recurso === rec);

console.log('GAS (simulado)');
G('configurarPlanilha')();
G('sincronizarLojas')();
t('sincronizarLojas traz as 3 lojas do site', () => assert.deepStrictEqual(G('ler_')('Lojas').map(l => l.id).sort(), ['cantinho-da-renda', 'doces-do-cajueiro', 'mm-artesanato']));
G('gerarLinksFaltantes')();
const links = planilha['Links (apague depois)'].slice(1).map(r => ({ id: r[0], k: r[2].split('#k=')[1] }));
const K = Object.fromEntries(links.map(l => [l.id, l.k]));
t('links de acesso gerados e só o hash fica na planilha', () => {
  assert.strictEqual(links.length, 3);
  assert.ok(G('ler_')('Lojas').every(l => /^[0-9a-f]{64}$/.test(l.chaveHash)));
  assert.ok(!JSON.stringify(planilha.Lojas).includes(K['mm-artesanato']));
});
t('acesso negado: sem chave, chave errada, loja inativa', () => {
  assert.strictEqual(chamar({ acao: 'status' }).ok, false);
  assert.strictEqual(chamar({ acao: 'status', k: 'x'.repeat(40) }).ok, false);
  const l = G('ler_')('Lojas').find(x => x.id === 'cantinho-da-renda'); l.ativo = 'NAO'; G('gravarLinha_')('Lojas', l, l._linha);
  assert.strictEqual(chamar({ acao: 'status', k: K['cantinho-da-renda'] }).ok, false);
  l.ativo = 'SIM'; G('gravarLinha_')('Lojas', l, l._linha);
});
t('status devolve recursos, grátis e período', () => {
  const s = chamar({ acao: 'status', k: K['mm-artesanato'] });
  assert.strictEqual(s.ok, true); assert.strictEqual(s.loja.id, 'mm-artesanato');
  assert.strictEqual(s.recursos.find(r => r.id === 'lista').gratuito, true);
  assert.strictEqual(s.recursos.find(r => r.id === 'radio').ativo, false);
  assert.ok(s.periodos.length >= 2);
});
t('validações da compra', () => {
  const k = K['mm-artesanato'];
  assert.match(chamar({ acao: 'comprar', k, recursos: ['carrinho'], meses: 1 }).erro, /inclua também/);
  assert.match(chamar({ acao: 'comprar', k, recursos: ['lista'], meses: 1 }).erro, /gratuito/);
  assert.match(chamar({ acao: 'comprar', k, recursos: ['inventado'], meses: 1 }).erro, /desconhecido/);
  assert.match(chamar({ acao: 'comprar', k, recursos: ['radio'], meses: 7 }).erro, /Período/);
  assert.match(chamar({ acao: 'comprar', k, recursos: [], meses: 1 }).erro, /ao menos um/);
});
let pedido;
t('compra: valor calculado no servidor (ignora valor do cliente) e Pix criado', () => {
  const r = chamar({ acao: 'comprar', k: K['mm-artesanato'], recursos: ['catalogo', 'carrinho'], meses: 3, valor: 1 });
  assert.strictEqual(r.ok, true); pedido = r.pedido;
  assert.strictEqual(pedido.valor, 108.3);           // (19+19) x 3 meses, 5% de desconto
  assert.strictEqual(pedido.status, 'pendente'); assert.strictEqual(pedido.qr, 'QR64' + mp.proximo);
  assert.ok(pedido.copiaCola.startsWith('PIX-COPIA-COLA-'));
});
t('enquanto não paga, continua pendente e nada é publicado', () => {
  assert.strictEqual(chamar({ acao: 'pedido', k: K['mm-artesanato'], id: pedido.id }).pedido.status, 'pendente');
  assert.strictEqual(repo.commits, 0);
});
t('outra loja não enxerga o pedido', () => assert.match(chamar({ acao: 'pedido', k: K['doces-do-cajueiro'], id: pedido.id }).erro, /não encontrado/));
t('pagamento com valor divergente NÃO libera', () => {
  const id = mp.proximo; mp.pagamentos[id].status = 'approved'; mp.pagamentos[id].transaction_amount = 1;
  assert.strictEqual(chamar({ acao: 'pedido', k: K['mm-artesanato'], id: pedido.id }).pedido.status, 'pendente');
  assert.ok(G('ler_')('Log').some(l => l.acao === 'pagamento_divergente'));
  mp.pagamentos[id].transaction_amount = 108.3;
});
t('pagamento aprovado: estende validade, publica no GitHub e fica "publicado"', () => {
  const r = chamar({ acao: 'pedido', k: K['mm-artesanato'], id: pedido.id }).pedido;
  assert.strictEqual(r.status, 'publicado');
  const esperado = maisDias(hoje(), 90);
  assert.strictEqual(validadeSheet('mm-artesanato', 'catalogo').validade, esperado);
  assert.strictEqual(validadeSheet('mm-artesanato', 'carrinho').validade, esperado);
  const pub = contratosPublicados();
  assert.deepStrictEqual(pub['mm-artesanato'], { carrinho: esperado, catalogo: esperado });
  assert.strictEqual(repo.commits, 1);
});
t('repetir a confirmação é idempotente (não estende de novo nem faz novo commit)', () => {
  chamar({ acao: 'pedido', k: K['mm-artesanato'], id: pedido.id }); G('rotina')();
  assert.strictEqual(validadeSheet('mm-artesanato', 'catalogo').validade, maisDias(hoje(), 90));
  assert.strictEqual(repo.commits, 1);
});
t('renovar com contrato vigente soma a partir da validade atual', () => {
  const r = chamar({ acao: 'comprar', k: K['mm-artesanato'], recursos: ['catalogo'], meses: 1 }).pedido;
  mp.pagamentos[mp.proximo].status = 'approved';
  assert.strictEqual(chamar({ acao: 'pedido', k: K['mm-artesanato'], id: r.id }).pedido.status, 'publicado');
  assert.strictEqual(validadeSheet('mm-artesanato', 'catalogo').validade, maisDias(hoje(), 120));
  assert.strictEqual(validadeSheet('mm-artesanato', 'carrinho').validade, maisDias(hoje(), 90));
});
t('GitHub fora: pedido fica "pago" e a rotina publica depois', () => {
  repo.falhar = true;
  const r = chamar({ acao: 'comprar', k: K['doces-do-cajueiro'], recursos: ['radio'], meses: 1 }).pedido;
  mp.pagamentos[mp.proximo].status = 'approved';
  assert.strictEqual(chamar({ acao: 'pedido', k: K['doces-do-cajueiro'], id: r.id }).pedido.status, 'pago');
  assert.strictEqual(props.PUBLICAR_PENDENTE, '1'); assert.ok(!contratosPublicados()['doces-do-cajueiro']);
  repo.falhar = false; G('rotina')();
  assert.strictEqual(G('buscarPedido_')(r.id).status, 'publicado');
  assert.ok(contratosPublicados()['doces-do-cajueiro'].radio); assert.strictEqual(props.PUBLICAR_PENDENTE, undefined);
});
t('contrato vencido não vai para o arquivo público', () => {
  G('gravarLinha_')('Contratos', { loja: 'mm-artesanato', recurso: 'bot', validade: '2020-01-01' });
  assert.ok(!('bot' in contratosPublicados()['mm-artesanato']) && !('bot' in JSON.parse(G('gerarArquivoContratos_')()).contratos['mm-artesanato']));
  const txt = G('gerarArquivoContratos_')(); assert.ok(!txt.includes('2020-01-01'));
});
t('datas que a planilha converta em Date são lidas corretamente', () => assert.strictEqual(G('normData_')(new Date('2027-01-05T03:00:00Z')), '2027-01-05'));
t('modo manual: mostra a chave, aguarda confirmação e o administrador confirma', () => {
  props.PIX_MODO = 'manual';
  const r = chamar({ acao: 'comprar', k: K['cantinho-da-renda'], recursos: ['telegram'], meses: 1 }).pedido;
  assert.strictEqual(r.status, 'aguardando_confirmacao'); assert.strictEqual(r.copiaCola, 'chave-pix-manual');
  assert.strictEqual(chamar({ acao: 'pedido', k: K['cantinho-da-renda'], id: r.id }).pedido.status, 'aguardando_confirmacao');
  assert.strictEqual(G('confirmarPedido_')(r.id, 'manual'), 'publicado');
  assert.ok(contratosPublicados()['cantinho-da-renda'].telegram);
  props.PIX_MODO = 'mercadopago';
});
t('erro interno não vaza detalhes', () => {
  siteFora = true; cacheMem['site_dados/planos.json'] = null; delete cacheMem['site_dados/planos.json'];
  const r = chamar({ acao: 'status', k: K['mm-artesanato'] }); siteFora = false;
  assert.strictEqual(r.ok, false); assert.match(r.erro, /Erro interno/); assert.ok(!/planos|500/.test(r.erro));
});
t('corpo inválido e ação desconhecida', () => {
  assert.strictEqual(JSON.parse(G('doPost')({ postData: { contents: 'não é json' } }).texto).ok, false);
  assert.match(chamar({ acao: 'apagar', k: K['mm-artesanato'] }).erro, /inválida/);
});
t('limite de pedidos por hora', () => {
  let ultimo; for (let i = 0; i < 12; i++) ultimo = chamar({ acao: 'comprar', k: K['mm-artesanato'], recursos: ['radio'], meses: 1 });
  assert.match(ultimo.erro, /Muitas tentativas/);
});
console.log(`\n${ok} testes passaram` + (process.exitCode ? ' (HÁ FALHAS)' : ''));
