#!/usr/bin/env node
/* Confere todos os arquivos de dados do site. Uso (na pasta do projeto):  node scripts/validar-dados.js
   Sai com erro (código 1) se algo estiver inválido, então serve também no GitHub Action. */
const fs = require('fs'), path = require('path');
const { validarLoja } = require('./validar-loja.js');
const raiz = path.join(__dirname, '..');
const ler = f => JSON.parse(fs.readFileSync(path.join(raiz, f), 'utf8'));
let problemas = 0;
const falha = m => { problemas++; console.error('✗ ' + m); };

let config, indice;
try { config = ler('dados/config.json'); } catch (e) { falha('dados/config.json: ' + e.message); config = {}; }
try { indice = ler('dados/estabelecimentos.json').lojas; } catch (e) { falha('dados/estabelecimentos.json: ' + e.message); indice = []; }
const slugs = new Set(), ids = new Set();

for (const slug of indice) {
  if (slugs.has(slug)) { falha('slug repetido no índice: ' + slug); continue; }
  slugs.add(slug);
  const arq = `dados/lojas/${slug}.json`;
  let loja;
  try { loja = ler(arq); } catch (e) { falha(arq + ': ' + e.message); continue; }
  const r = validarLoja(loja, { slug, cloudinaryNome: config.cloudinaryNome, admin: true });
  if (loja.id !== undefined) { if (ids.has(loja.id)) falha(arq + ': id repetido (' + loja.id + ')'); ids.add(loja.id); }
  if (r.ok) console.log('✓ ' + arq);
  else r.erros.forEach(m => falha(arq + ' → ' + m));
}
// contratos só podem citar lojas que existem
try {
  const c = ler('dados/contratos.json').contratos || {};
  Object.keys(c).forEach(s => { if (!slugs.has(s)) falha('dados/contratos.json cita uma loja que não existe: ' + s); });
} catch (e) { falha('dados/contratos.json: ' + e.message); }
for (const f of ['dados/planos.json', 'dados/site.json']) { try { ler(f); } catch (e) { falha(f + ': ' + e.message); } }
// anúncios: precisam ser listas
for (const f of ['dados/anuncios-home.json', 'dados/anuncios-lojas.json']) {
  try { const d = ler(f); if (!Array.isArray(d) && !Array.isArray(d.anuncios)) falha(f + ': precisa ser uma lista [ ... ]'); }
  catch (e) { falha(f + ': ' + e.message); }
}
// configuração: os campos que o painel e o site usam
if (config.periodos !== undefined && !Array.isArray(config.periodos)) falha('dados/config.json: "periodos" precisa ser uma lista');
if (config.atualizacaoSegundos !== undefined && !(Number(config.atualizacaoSegundos) >= 0)) falha('dados/config.json: "atualizacaoSegundos" precisa ser um número (0 ou mais)');
if (config.gasUrl && !/^https:\/\//.test(config.gasUrl)) falha('dados/config.json: "gasUrl" precisa começar com https://');

console.log(problemas ? `\n${problemas} problema(s) encontrado(s).` : '\nTudo certo: dados válidos.');
process.exit(problemas ? 1 : 0);
