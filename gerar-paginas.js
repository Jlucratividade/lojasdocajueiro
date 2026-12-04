#!/usr/bin/env node
/* Gera uma pasta por loja (ex.: mm-artesanato/index.html) para ter URLs limpas:
   https://seudominio.com.br/mm-artesanato
   Uso: node gerar-paginas.js   (rode sempre que adicionar/remover lojas e envie as pastas ao GitHub) */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const lerJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const ids = lerJson('dados/estabelecimentos.json').lojas;

const site = JSON.parse(fs.readFileSync('dados/site.json', 'utf8'));
const SITE = site.url.replace(/\/+$/, '');
const absoluto = c => /^https?:\/\//.test(c) ? c : `${SITE}/${String(c).replace(/^\/+/, '')}`;
const modelo = fs.readFileSync('loja.html', 'utf8');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const reservados = new Set(['css', 'js', 'dados', 'data', 'img', 'index', 'loja', 'adm', 'admin', 'gas', 'estabelecimentos', 'ferramentas', 'assets', 'modelo', 'scripts', 'esquema', 'sw', 'manifest']);

for (const id of ids) {
  if (!/^[a-z0-9-]+$/.test(id) || reservados.has(id)) { console.error('Id inválido ou reservado, ignorado:', id); continue; }
  const arquivoLoja = `dados/lojas/${id}.json`;
  if (!fs.existsSync(arquivoLoja)) { console.error('Arquivo da loja não encontrado:', id); continue; }
  const loja = lerJson(arquivoLoja);

  const desc = esc(loja.slogan || loja.descricao || 'Loja da Galeria do Cajueiro');
  const titulo = esc(loja.nome.replace(/\s*\(EXEMPLO\)$/, ''));
  // Imagem de preview: campo "imagemCompartilhar" da loja > img/compartilhar/<id>.jpg > imagem padrão do site
  const imagem = loja.imagemCompartilhar ||
    (fs.existsSync(`img/compartilhar/${id}.jpg`) ? `img/compartilhar/${id}.jpg` : site.imagemPadrao);
  const urlPagina = `${SITE}/${id}/`;
  const meta = `<title>${titulo} • ${esc(site.nome)}</title>
  <meta name="description" content="${desc}">
  <link rel="canonical" href="${urlPagina}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(site.nome)}">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:url" content="${urlPagina}">
  <meta property="og:title" content="${titulo}">
  <meta property="og:description" content="${desc}">
  <meta property="og:image" content="${esc(absoluto(imagem))}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${titulo} • ${esc(site.nome)}">
  <meta name="twitter:card" content="summary_large_image">`;
  const html = modelo
    .replace('<title>Loja • Galeria do Cajueiro</title>', meta)
    // <base href="../"> faz css/, js/, dados/ e links relativos funcionarem dentro da pasta
    .replace('<meta charset="UTF-8">', `<meta charset="UTF-8">\n  <base href="../">\n  <script>window.LOJA_ID = ${JSON.stringify(id)};</script>`);

  fs.mkdirSync(id, { recursive: true });
  fs.writeFileSync(path.join(id, 'index.html'), html);
  console.log('ok', id + '/index.html');
}

/* ---- PWA: lista de arquivos para uso offline + versão do cache (sw-lista.js) ---- */
const arquivos = ['./', 'index.html', 'loja.html', 'manifest.webmanifest',
  'css/estilo.css', 'js/tailwind-config.js', 'js/comum.js', 'js/modulos.js', 'js/app-galeria.js', 'js/app-loja.js', 'js/pwa.js', 'js/radio.js', 'js/anuncios.js',
  'img/icone-192.png', 'img/icone-512.png', 'img/icone-maskable-512.png', 'img/apple-touch-icon.png', 'img/anuncios/exemplo-1.jpg', 'img/anuncios/exemplo-2.jpg', 'img/anuncios/exemplo-1-loja.jpg', 'img/anuncios/exemplo-2-loja.jpg',
  'dados/config.json', 'dados/planos.json', 'dados/contratos.json', 'dados/anuncios-home.json', 'dados/anuncios-lojas.json', 'dados/estabelecimentos.json',
  ...ids.map(id => `dados/lojas/${id}.json`),
  ...ids.filter(id => fs.existsSync(path.join(id, 'index.html'))).map(id => `${id}/`),
  'https://cdn.tailwindcss.com'];
const hash = crypto.createHash('sha1');
for (const a of arquivos) {
  // dados/ fica fora da versão: os dados têm atualização própria (config.json), sem reinstalar o app
  if (a.startsWith('http') || a === './' || a.startsWith('dados/')) continue;
  const f = a.endsWith('/') ? path.join(a, 'index.html') : a;
  if (fs.existsSync(f)) hash.update(fs.readFileSync(f));
}
fs.writeFileSync('sw-lista.js', `/* GERADO por gerar-paginas.js, não edite */\nself.VERSAO = ${JSON.stringify(hash.digest('hex').slice(0, 10))};\nself.PRECACHE = ${JSON.stringify(arquivos, null, 2)};\n`);
console.log('ok sw-lista.js');
