#!/usr/bin/env node
/* Testes automáticos do validador. Uso:  node scripts/testar-validacao.js */
const { validarLoja } = require('./validar-loja.js');
const fs = require('fs');
const base = () => JSON.parse(fs.readFileSync(__dirname + '/../dados/lojas/mm-artesanato.json', 'utf8'));
const opc = { slug: 'mm-artesanato', id: '001', cloudinaryNome: 'db4i3tch0' };
const IMG = 'https://res.cloudinary.com/db4i3tch0/image/upload/v1/mm-artesanato/foto.jpg';
let falhas = 0;
function caso(nome, mexer, esperaOk, trecho) {
  const l = base(); mexer(l);
  const r = validarLoja(l, opc);
  const certo = r.ok === esperaOk && (!trecho || r.erros.some(e => e.includes(trecho)));
  console.log((certo ? '✓ ' : '✗ ') + nome + (r.ok ? '' : '  → ' + r.erros[0]));
  if (!certo) falhas++;
}
caso('loja original é válida', () => {}, true);
caso('recusa mapaUrl com javascript:', l => l.endereco.mapaUrl = 'javascript:alert(1)', false, 'mapaUrl');
caso('recusa mapaUrl de site qualquer', l => l.endereco.mapaUrl = 'https://site-falso.com/maps', false, 'não permitido');
caso('recusa imagem de outro site', l => l.capa = 'https://evil.com/x.jpg', false, 'Cloudinary');
caso('recusa imagem de outra conta Cloudinary', l => l.capa = 'https://res.cloudinary.com/outra/image/upload/v1/mm-artesanato/a.jpg', false, 'Cloudinary');
caso('recusa imagem da pasta de outra loja', l => { l.capa = 'https://res.cloudinary.com/db4i3tch0/image/upload/v1/outra-loja/a.jpg'; }, false, 'Cloudinary');
caso('recusa URL com aspas (injeção de atributo)', l => l.capa = IMG + '" onerror="alert(1)', false);
caso('recusa foto com publicId de outra pasta', l => { l.fotos = [{ url: IMG, publicId: 'outra-loja/a', ordem: 1 }]; }, false, 'pasta da loja');
caso('recusa foto sem link', l => { l.fotos = [{ legenda: 'x', ordem: 1 }]; }, false, 'obrigatório');
caso('recusa imagem de produto de outro site', l => { l.produtos[0].imagem = 'https://evil.com/p.jpg'; }, false, 'Cloudinary');
caso('aceita foto da galeria válida', l => { l.fotos = [{ url: IMG, publicId: 'mm-artesanato/foto', legenda: 'Interior', ordem: 1 }]; }, true);
caso('recusa WhatsApp com letras', l => l.contato.whatsapp = '5584<script>', false, 'whatsapp');
caso('recusa instagram com caracteres estranhos', l => l.redes.instagram = 'a" onmouseover="x', false, 'instagram');
caso('recusa ícone inventado', l => l.icone = 'constructor', false, 'icone');
caso('recusa nome muito longo', l => l.nome = 'x'.repeat(81), false, 'máximo');
caso('recusa nome vazio', l => l.nome = '   ', false, 'obrigatório');
caso('recusa horário inválido', l => l.horario.seg = '18:00-08:00', false, 'horario.seg');
caso('recusa streamUrl http://', l => l.recursos.radio.streamUrl = 'http://radio.com/s', false, 'https');
caso('recusa telegram fora de t.me', l => l.recursos.telegram.url = 'https://evil.com/c', false, 'não permitido');
caso('recusa recurso desconhecido', l => l.recursos.hack = {}, false, 'desconhecido');
caso('recusa lista enorme de produtos', l => l.produtos = Array(201).fill({ nome: 'x' }), false, 'máximo de 200');
caso('texto com HTML é aceito como texto (será escapado na tela)', l => l.slogan = '<b>oi</b> & cia', true);

// id e slug nunca vêm do lojista: se tentar trocar, dá erro e o "limpo" mantém o cadastro
let l = base(); l.slug = 'outra-loja'; l.id = '999';
let r = validarLoja(l, opc);
const protegido = !r.ok && r.limpo.slug === 'mm-artesanato' && r.limpo.id === '001';
console.log((protegido ? '✓ ' : '✗ ') + 'slug e id vêm do cadastro, não do lojista'); if (!protegido) falhas++;

// recurso sem contrato
l = base(); r = validarLoja(l, { ...opc, recursosPermitidos: ['bot'] });
const semContrato = !r.ok && r.erros.some(e => e.includes('não contratado'));
console.log((semContrato ? '✓ ' : '✗ ') + 'recusa recurso que não está no contrato'); if (!semContrato) falhas++;

// campos desconhecidos são descartados
l = base(); l.campoNovo = 'x'; l.contato.extra = 'y'; r = validarLoja(l, opc);
const descarta = r.ok && !('campoNovo' in r.limpo) && !('extra' in r.limpo.contato);
console.log((descarta ? '✓ ' : '✗ ') + 'descarta campos desconhecidos'); if (!descarta) falhas++;

console.log(falhas ? `\n${falhas} teste(s) falharam.` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
