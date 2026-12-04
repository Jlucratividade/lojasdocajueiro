/* VALIDAÇÃO E LIMPEZA DOS DADOS DE UMA LOJA (modelo v1)
   Sem dependências: roda no Node (linha de comando e GitHub Action) e pode ser colada no Apps Script.
   Uso:  const r = validarLoja(dadosRecebidos, opcoes);
         r.ok      → true se não há erros
         r.erros   → lista de mensagens em português (para mostrar ao lojista)
         r.limpo   → cópia só com os campos permitidos, já limpa (é ISSO que se grava, nunca a entrada original)
   Opções:
         slug, id           valores do cadastro (id e slug NUNCA vêm do lojista)
         cloudinaryNome     se informado, imagens só do Cloudinary dessa conta e da pasta <slug>/
         recursosPermitidos lista de recursos contratados (se informada, os outros são recusados)
         admin              true para aceitar campos só do administrador (imagemCompartilhar) */
(function (raiz) {
  const ICONES = ['caju', 'rede', 'cesto', 'croche', 'bolsa', 'luminaria', 'doce', 'loja'];
  const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
  const RESERVADOS = ['css', 'js', 'dados', 'data', 'img', 'index', 'loja', 'adm', 'admin', 'gas', 'estabelecimentos', 'ferramentas',
    'assets', 'modelo', 'scripts', 'esquema', 'sw', 'manifest'];
  const HOSTS_MAPA = ['www.google.com', 'google.com', 'maps.google.com', 'maps.app.goo.gl', 'goo.gl',
    'www.openstreetmap.org', 'waze.com', 'www.waze.com', 'ul.waze.com'];
  const TIPOS_BOT = ['texto', 'horario', 'local', 'vitrine', 'whatsapp', 'instagram'];
  const RECURSOS = ['radio', 'vitrine', 'catalogo', 'telegram', 'bot'];

  function validarLoja(entrada, opc) {
    opc = opc || {};
    const erros = [];
    const err = (campo, msg) => erros.push(campo + ': ' + msg);
    const eh = v => v && typeof v === 'object' && !Array.isArray(v);
    const vazio = v => v === undefined || v === null || v === '';
    if (!eh(entrada)) return { ok: false, erros: ['Os dados da loja não são válidos.'], limpo: null };

    /* ----- leitores: devolvem o valor limpo ou undefined (e registram o erro) ----- */
    function texto(v, campo, max, obrigatorio, multilinha) {
      if (vazio(v)) { if (obrigatorio) err(campo, 'é obrigatório.'); return undefined; }
      if (typeof v !== 'string') { err(campo, 'precisa ser um texto.'); return undefined; }
      // remove caracteres de controle (menos quebra de linha em textos longos) e espaços nas pontas
      let t = v.replace(multilinha ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, '').trim();
      if (!t) { if (obrigatorio) err(campo, 'é obrigatório.'); return undefined; }
      if (t.length > max) { err(campo, 'máximo de ' + max + ' caracteres (tem ' + t.length + ').'); return undefined; }
      return t;
    }
    function padrao(v, campo, regex, dica) {
      const t = texto(v, campo, 200);
      if (t === undefined) return undefined;
      if (!regex.test(t)) { err(campo, dica); return undefined; }
      return t;
    }
    function url(v, campo, max, hosts) {
      const t = texto(v, campo, max || 300);
      if (t === undefined) return undefined;
      let u; try { u = new URL(t); } catch (_) { err(campo, 'link inválido.'); return undefined; }
      if (u.protocol !== 'https:') { err(campo, 'o link precisa começar com https://'); return undefined; }
      if (hosts && hosts.indexOf(u.hostname) < 0) { err(campo, 'endereço não permitido (' + u.hostname + ').'); return undefined; }
      return t;
    }
    function imagem(v, campo) {
      const t = url(v, campo, 400);
      if (t === undefined) return undefined;
      if (opc.cloudinaryNome) {
        const n = escRegex(opc.cloudinaryNome), p = opc.slug ? escRegex(opc.slug) : '[a-z0-9-]+';
        const re = new RegExp('^https://res\\.cloudinary\\.com/' + n + '/image/upload/(?:[A-Za-z0-9_,.:-]+/)*?v\\d+/' + p + '/[^?#\\s]+$');
        if (!re.test(t)) { err(campo, 'a imagem precisa ser enviada pelo painel (Cloudinary, pasta da sua loja).'); return undefined; }
      }
      return t;
    }
    function lista(v, campo, max) {
      if (vazio(v)) return [];
      if (!Array.isArray(v)) { err(campo, 'precisa ser uma lista.'); return []; }
      if (v.length > max) { err(campo, 'máximo de ' + max + ' itens (tem ' + v.length + ').'); return v.slice(0, max); }
      return v;
    }
    function inteiro(v, campo, min, max) {
      if (vazio(v)) return undefined;
      if (!Number.isInteger(v) || v < min || v > max) { err(campo, 'número inteiro entre ' + min + ' e ' + max + '.'); return undefined; }
      return v;
    }
    function escRegex(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function pronto(o) { // tira campos indefinidos
      const r = {}; Object.keys(o).forEach(k => { if (o[k] !== undefined) r[k] = o[k]; }); return r;
    }

    const limpo = { versaoEsquema: 1 };

    /* ----- identidade: vem do cadastro, nunca do lojista ----- */
    if (entrada.versaoEsquema !== 1) err('versaoEsquema', 'precisa ser 1.');
    limpo.id = opc.id !== undefined ? String(opc.id) : padrao(entrada.id, 'id', /^[A-Za-z0-9_-]{1,20}$/, 'use letras, números, - ou _ (até 20).');
    limpo.slug = opc.slug !== undefined ? String(opc.slug) : padrao(entrada.slug, 'slug', /^[a-z0-9]+(-[a-z0-9]+)*$/, 'use só a-z, 0-9 e hífen.');
    if (opc.slug !== undefined && entrada.slug !== opc.slug) err('slug', 'não confere com o cadastro (' + opc.slug + ').');
    if (opc.id !== undefined && String(entrada.id) !== String(opc.id)) err('id', 'não confere com o cadastro (' + opc.id + ').');
    if (limpo.slug && (limpo.slug.length < 2 || limpo.slug.length > 60)) err('slug', 'de 2 a 60 caracteres.');
    if (limpo.slug && RESERVADOS.indexOf(limpo.slug) >= 0) err('slug', 'nome reservado pelo sistema.');

    /* ----- dados gerais ----- */
    limpo.nome = texto(entrada.nome, 'nome', 80, true);
    limpo.categoria = texto(entrada.categoria, 'categoria', 40);
    limpo.slogan = texto(entrada.slogan, 'slogan', 120);
    limpo.descricao = texto(entrada.descricao, 'descricao', 1000, false, true);
    if (!vazio(entrada.icone)) {
      if (ICONES.indexOf(entrada.icone) < 0) err('icone', 'use um destes: ' + ICONES.join(', ') + '.'); else limpo.icone = entrada.icone;
    }
    limpo.tags = lista(entrada.tags, 'tags', 15).map((t, i) => texto(t, 'tags[' + i + ']', 30)).filter(Boolean);
    if (!vazio(entrada.logo)) limpo.logo = imagem(entrada.logo, 'logo');

    /* ----- endereço ----- */
    const e = eh(entrada.endereco) ? entrada.endereco : {};
    limpo.endereco = pronto({
      texto: texto(e.texto, 'endereco.texto', 200), rua: texto(e.rua, 'endereco.rua', 100), numero: texto(e.numero, 'endereco.numero', 20),
      bairro: texto(e.bairro, 'endereco.bairro', 60), cidade: texto(e.cidade, 'endereco.cidade', 60),
      estado: vazio(e.estado) ? undefined : padrao(e.estado, 'endereco.estado', /^[A-Za-z]{2}$/, 'use a sigla com 2 letras (ex.: RN).'),
      cep: vazio(e.cep) ? undefined : padrao(e.cep, 'endereco.cep', /^\d{5}-?\d{3}$/, 'formato 59000-000.'),
      referencia: texto(e.referencia, 'endereco.referencia', 200),
      mapaUrl: vazio(e.mapaUrl) ? undefined : url(e.mapaUrl, 'endereco.mapaUrl', 500, HOSTS_MAPA)
    });

    /* ----- contato e redes ----- */
    const c = eh(entrada.contato) ? entrada.contato : {};
    limpo.contato = pronto({
      whatsapp: vazio(c.whatsapp) ? undefined : padrao(String(c.whatsapp), 'contato.whatsapp', /^\d{12,13}$/, 'só dígitos com 55 + DDD + número (ex.: 5584999999999).'),
      telefone: vazio(c.telefone) ? undefined : padrao(c.telefone, 'contato.telefone', /^[0-9 ()+-]{8,30}$/, 'use só números, espaços, parênteses, + e -.'),
      emailPublico: vazio(c.emailPublico) ? undefined : padrao(c.emailPublico, 'contato.emailPublico', /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/, 'e-mail inválido.')
    });
    const rd = eh(entrada.redes) ? entrada.redes : {};
    let insta = vazio(rd.instagram) ? undefined : String(rd.instagram).trim().replace(/^@/, '');
    if (insta !== undefined && !/^[A-Za-z0-9._]{1,30}$/.test(insta)) { err('redes.instagram', 'use só o nome de usuário (letras, números, ponto e _).'); insta = undefined; }
    limpo.redes = pronto({ instagram: insta, site: vazio(rd.site) ? undefined : url(rd.site, 'redes.site', 200) });

    /* ----- horário ----- */
    limpo.horario = {};
    if (!vazio(entrada.horario)) {
      if (!eh(entrada.horario)) err('horario', 'formato inválido.');
      else Object.keys(entrada.horario).forEach(d => {
        if (DIAS.indexOf(d) < 0) { err('horario', 'dia desconhecido: ' + d + '.'); return; }
        const t = String(entrada.horario[d]).trim().toLowerCase();
        if (t === 'fechado') { limpo.horario[d] = 'fechado'; return; }
        const ok = /^\d{1,2}:\d{2}-\d{1,2}:\d{2}(,\d{1,2}:\d{2}-\d{1,2}:\d{2}){0,3}$/.test(t) && t.split(',').every(p => {
          const m = p.match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/), a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4];
          return +m[1] < 24 && +m[3] < 24 && +m[2] < 60 && +m[4] < 60 && a < b;
        });
        if (!ok) err('horario.' + d, 'use "08:00-12:00,14:00-18:00" (começo antes do fim) ou "fechado".'); else limpo.horario[d] = t;
      });
    }

    /* ----- serviços e produtos ----- */
    limpo.servicos = lista(entrada.servicos, 'servicos', 30).map((s, i) => {
      if (!eh(s)) { err('servicos[' + i + ']', 'formato inválido.'); return null; }
      return pronto({ nome: texto(s.nome, 'servicos[' + i + '].nome', 60, true), descricao: texto(s.descricao, 'servicos[' + i + '].descricao', 200) });
    }).filter(Boolean);
    limpo.produtos = lista(entrada.produtos, 'produtos', 200).map((p, i) => {
      const k = 'produtos[' + i + ']';
      if (!eh(p)) { err(k, 'formato inválido.'); return null; }
      let preco;
      if (!vazio(p.preco)) {
        if (typeof p.preco !== 'number' || !isFinite(p.preco) || p.preco < 0 || p.preco > 1000000) err(k + '.preco', 'número entre 0 e 1.000.000.'); else preco = p.preco;
      }
      let icone; if (!vazio(p.icone)) { if (ICONES.indexOf(p.icone) < 0) err(k + '.icone', 'ícone desconhecido.'); else icone = p.icone; }
      return pronto({
        nome: texto(p.nome, k + '.nome', 80, true), descricao: texto(p.descricao, k + '.descricao', 300), preco: preco,
        categoria: texto(p.categoria, k + '.categoria', 40), imagem: vazio(p.imagem) ? undefined : imagem(p.imagem, k + '.imagem'), icone: icone
      });
    }).filter(Boolean);

    /* ----- imagens ----- */
    let principais = 0;
    limpo.imagens = lista(entrada.imagens, 'imagens', 30).map((im, i) => {
      const k = 'imagens[' + i + ']';
      if (!eh(im)) { err(k, 'formato inválido.'); return null; }
      const u = imagem(im.url, k + '.url');
      if (!u) { if (vazio(im.url)) err(k + '.url', 'é obrigatório.'); return null; }
      let pid;
      if (!vazio(im.publicId)) {
        pid = padrao(im.publicId, k + '.publicId', /^[A-Za-z0-9_\-\/.]{1,200}$/, 'identificador inválido.');
        if (pid && opc.slug && pid.indexOf(opc.slug + '/') !== 0) { err(k + '.publicId', 'precisa estar na pasta da loja (' + opc.slug + '/).'); pid = undefined; }
        if (pid && u.indexOf('/' + pid) < 0) { err(k + '.publicId', 'não confere com o link da imagem.'); pid = undefined; }
      }
      if (im.principal === true) principais++;
      return pronto({ publicId: pid, url: u, legenda: texto(im.legenda, k + '.legenda', 100), principal: im.principal === true, ordem: inteiro(im.ordem, k + '.ordem', 1, 999) });
    }).filter(Boolean);
    if (principais > 1) err('imagens', 'só uma imagem pode ser a principal.');

    /* ----- recursos (cada um com seus campos) ----- */
    limpo.recursos = {};
    const rec = eh(entrada.recursos) ? entrada.recursos : {};
    Object.keys(rec).forEach(nome => {
      const r = rec[nome], k = 'recursos.' + nome;
      if (RECURSOS.indexOf(nome) < 0) { err(k, 'recurso desconhecido.'); return; }
      if (opc.recursosPermitidos && opc.recursosPermitidos.indexOf(nome) < 0) { err(k, 'recurso não contratado.'); return; }
      if (!eh(r)) { err(k, 'formato inválido.'); return; }
      if (nome === 'radio') {
        limpo.recursos.radio = pronto({ nome: texto(r.nome, k + '.nome', 60), descricao: texto(r.descricao, k + '.descricao', 200), streamUrl: url(r.streamUrl, k + '.streamUrl', 300) });
        if (!limpo.recursos.radio.streamUrl) err(k + '.streamUrl', 'é obrigatório.');
      } else if (nome === 'telegram') {
        limpo.recursos.telegram = pronto({ url: url(r.url, k + '.url', 200, ['t.me', 'telegram.me']) });
        if (!limpo.recursos.telegram.url) err(k + '.url', 'é obrigatório.');
      } else if (nome === 'vitrine') {
        limpo.recursos.vitrine = pronto({ sobretitulo: texto(r.sobretitulo, k + '.sobretitulo', 60), titulo: texto(r.titulo, k + '.titulo', 80), intervaloMs: inteiro(r.intervaloMs, k + '.intervaloMs', 2000, 30000) });
      } else if (nome === 'catalogo') {
        limpo.recursos.catalogo = pronto({ sobretitulo: texto(r.sobretitulo, k + '.sobretitulo', 60), titulo: texto(r.titulo, k + '.titulo', 80) });
      } else if (nome === 'bot') {
        limpo.recursos.bot = pronto({
          nome: texto(r.nome, k + '.nome', 60), saudacao: texto(r.saudacao, k + '.saudacao', 200), respostaPadrao: texto(r.respostaPadrao, k + '.respostaPadrao', 200),
          opcoes: lista(r.opcoes, k + '.opcoes', 12).map((o, i) => {
            const ko = k + '.opcoes[' + i + ']';
            if (!eh(o)) { err(ko, 'formato inválido.'); return null; }
            if (TIPOS_BOT.indexOf(o.tipo) < 0) { err(ko + '.tipo', 'use um destes: ' + TIPOS_BOT.join(', ') + '.'); return null; }
            return pronto({ rotulo: texto(o.rotulo, ko + '.rotulo', 30, true), tipo: o.tipo, resposta: texto(o.resposta, ko + '.resposta', 300),
              palavras: lista(o.palavras, ko + '.palavras', 15).map((w, j) => texto(w, ko + '.palavras[' + j + ']', 30)).filter(Boolean) });
          }).filter(Boolean)
        });
      }
    });

    /* ----- campos do administrador e data ----- */
    if (opc.admin && !vazio(entrada.imagemCompartilhar)) limpo.imagemCompartilhar = texto(entrada.imagemCompartilhar, 'imagemCompartilhar', 300);
    if (!vazio(entrada.atualizadoEm)) limpo.atualizadoEm = padrao(entrada.atualizadoEm, 'atualizadoEm', /^\d{4}-\d{2}-\d{2}(T[\d:.+\-Z]{1,30})?$/, 'data no formato AAAA-MM-DDTHH:MM:SS-03:00.');

    return { ok: erros.length === 0, erros: erros, limpo: pronto(limpo) };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { validarLoja, RESERVADOS, ICONES };
  else raiz.validarLoja = validarLoja;
})(typeof globalThis !== 'undefined' ? globalThis : this);
