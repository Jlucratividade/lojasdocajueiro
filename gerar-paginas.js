#!/usr/bin/env node
/* Gera uma pasta por loja (ex.: mm-artesanato/index.html) para ter URLs limpas:
   https://seudominio.com.br/mm-artesanato
   Uso: node gerar-paginas.js   (rode sempre que adicionar/remover lojas e envie as pastas ao GitHub) */
const fs = require('fs'), path = require('path'), vm = require('vm');

const Galeria = { ids: [], lojas: {}, registrar(l) { if (l && l.id) this.lojas[l.id] = l; } };
const rodar = f => vm.runInNewContext(fs.readFileSync(f, 'utf8'), { Galeria });
rodar('data/lojas/index.js');

const modelo = fs.readFileSync('loja.html', 'utf8');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const reservados = new Set(['css', 'js', 'data', 'img', 'index', 'loja']);

for (const id of Galeria.ids) {
  if (!/^[a-z0-9-]+$/.test(id) || reservados.has(id)) { console.error('Id inválido ou reservado, ignorado:', id); continue; }
  rodar(`data/lojas/${id}.js`);
  const loja = Galeria.lojas[id];
  if (!loja) { console.error('Arquivo da loja não encontrado:', id); continue; }

  const desc = esc(loja.slogan || loja.descricao || 'Loja da Galeria do Cajueiro');
  const html = modelo
    .replace('<title>Loja • Galeria do Cajueiro</title>',
      `<title>${esc(loja.nome)} • Galeria do Cajueiro</title>\n  <meta name="description" content="${desc}">\n  <meta property="og:title" content="${esc(loja.nome)}">\n  <meta property="og:description" content="${desc}">`)
    // <base href="../"> faz css/, js/, data/ e links relativos funcionarem dentro da pasta
    .replace('<meta charset="UTF-8">', `<meta charset="UTF-8">\n  <base href="../">\n  <script>window.LOJA_ID = ${JSON.stringify(id)};</script>`);

  fs.mkdirSync(id, { recursive: true });
  fs.writeFileSync(path.join(id, 'index.html'), html);
  console.log('ok', id + '/index.html');
}
