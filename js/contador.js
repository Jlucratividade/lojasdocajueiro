/* CONTADOR DE VISITAS E CLIQUES (próprio, gravado no Supabase)
   - Tudo é anotado no aparelho. O envio ao banco acontece ao abrir o app (o que ficou de antes) e ao sair dele.
   - Não guarda nome, telefone, IP nem texto digitado. A cidade vem do rastreador que já existe.
   PARA DESLIGAR TUDO: troque LIGADO para false. PARA RETIRAR: apague este arquivo, as linhas <script src="js/contador.js">
   e rode o final de ferramentas/supabase-contador.sql. Nada mais no app depende dele. */
(function () {
  const LIGADO = true;
  const URL_BANCO = 'https://nzixzyzjstkstjqvqngl.supabase.co';
  const CHAVE_PUBLICA = 'sb_publishable_k-S4Ca39W2x6vWolDUp95g_sCozXukx';
  const FILA = 'cajueiro-metricas', ENVIO = 'cajueiro-metricas-envio', TOTAIS = 'cajueiro-metricas-totais',
        VISTOS = 'cajueiro-metricas-vistos', APARELHO = 'cajueiro-metricas-aparelho', SESSAO = 'cajueiro-metricas-enviado', ULTIMO = 'cajueiro-metricas-ultimo';
  const script = document.currentScript;
  window.contar = () => {};
  if (!LIGADO) return;

  try {   // qualquer falha aqui é silenciosa: o contador nunca pode atrapalhar o app
    const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch (e) { return padrao; } };
    const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Fortaleza' });
    const limpo = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9:]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

    /* ---------- que página é esta ---------- */
    const q = new URLSearchParams(location.search), caminho = location.pathname.replace(/\.html$/, '').replace(/\/(index)?$/, '');
    const nome = caminho.split('/').pop() || '';
    const publica = caminho.match(/\/parceiro\/([a-z0-9-]+)$/);
    let loja = '_home', pagina = 'home';
    if (script.dataset.loja) { loja = script.dataset.loja; pagina = script.dataset.pagina || 'propria'; }   // página própria de loja paga
    else if (nome === 'parceiro' && q.get('p')) { loja = q.get('p').trim().toLowerCase(); pagina = q.get('pagina') || 'ficha'; }
    else if (publica) { loja = publica[1]; pagina = 'ficha'; }
    else if (['cadastro', 'termos', 'politica'].includes(nome)) { loja = '_' + nome; pagina = nome; }
    pagina = limpo(pagina);
    const chavePagina = `${loja}/ver:${pagina}`;

    /* ---------- anotar ---------- */
    function contar(recurso, de = loja) {
      const fila = ler(FILA, {}), k = `${hoje()}|${de}|${limpo(recurso)}`;
      if (!(k in fila) && Object.keys(fila).length >= 150) return;
      fila[k] = Math.min((fila[k] || 0) + 1, 200);
      gravar(FILA, fila);
    }
    window.contar = (r, de) => { try { contar(r, de); } catch (e) {} };

    /* ---------- enviar: ao abrir o app (o que ficou de antes) e ao sair dele ---------- */
    const INTERVALO = 60000;                          // mínimo entre envios deste aparelho (o banco também confere)
    let enviando = false;
    async function enviar(saindo) {
      if (enviando) return;
      if (saindo) {
        if (Date.now() - ler(ULTIMO, 0) < INTERVALO) return;          // fica para depois
        if (!ler(ENVIO, null) && !Object.keys(ler(FILA, {})).length) return;
      } else {                                                        // abertura: uma vez só, mesmo trocando de página
        try { if (sessionStorage.getItem(SESSAO)) return; sessionStorage.setItem(SESSAO, '1'); } catch (e) { return; }
      }
      enviando = true;
      try {
        let id = ler(APARELHO, null);
        if (!id || id.dia !== hoje()) { id = { dia: hoje(), id: Math.random().toString(36).slice(2) + Date.now().toString(36) }; gravar(APARELHO, id); }
        let lote = ler(ENVIO, null);
        if (!lote) {
          const fila = ler(FILA, {});
          if (Object.keys(fila).length) {
            lote = { lote: id.id + '-' + Date.now().toString(36), eventos: Object.entries(fila).map(([k, n]) => [...k.split('|'), n]) };
            gravar(ENVIO, lote);
            try { localStorage.removeItem(FILA); } catch (e) {}
          }
        }
        if (lote) gravar(ULTIMO, Date.now());
        const g = ler('visita_geo_cache', {});
        const cidade = g.cidade && g.cidade !== 'Desconhecida' ? [g.cidade, g.estado, g.pais].filter(Boolean).join(', ') : '';
        /* keepalive: o pedido termina mesmo com a página fechando */
        const r = await fetch(`${URL_BANCO}/rest/v1/rpc/metricas`, { method: 'POST', keepalive: true,
          headers: { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p: { aparelho: id.id, cidade, ...(lote || {}) } }) });
        if (!r.ok) { console.warn('contador: o banco respondeu', r.status, await r.text()); return; }   // o lote fica guardado
        const resp = await r.json();
        if (resp.ok && lote && ler(ENVIO, {}).lote === lote.lote) try { localStorage.removeItem(ENVIO); } catch (e) {}
        if (resp.totais) { gravar(TOTAIS, resp.totais); mostrar(); }
      } finally { enviando = false; }
    }

    /* "sair do app" = fechar ou ir para outro aplicativo. Passar de uma página a outra daqui não conta. */
    let interno = 0;
    const navegando = () => { interno = Date.now(); };
    window.navigation?.addEventListener('navigate', e => {
      if (!e.hashChange && new URL(e.destination.url).origin === location.origin && !e.downloadRequest) navegando();
    });
    document.addEventListener('click', ev => {
      const a = ev.target.closest?.('a[href], .loja[data-slug], .story[data-slug]');
      if (a && a.target !== '_blank' && (!a.href || (a.origin === location.origin && !a.getAttribute('href').startsWith('#')))) navegando();
    }, true);
    const sair = () => { if (Date.now() - interno > 3000) enviar(true).catch(() => {}); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sair(); });
    addEventListener('pagehide', sair);

    /* ---------- número discreto perto do rodapé ---------- */
    const selo = () => {
      let el = document.getElementById('visualizacoes');
      if (!el) {
        el = document.createElement('div'); el.id = 'visualizacoes';
        el.style.cssText = 'width:fit-content;margin:6px auto;padding:1px 10px;border-radius:10px;font:11px/1.6 system-ui,sans-serif;color:#66716c;background:rgba(255,255,255,.85)';
      }
      return el;
    };
    function mostrar() {
      const pendentes = l => l.filter(e => e[1] === loja && e[2] === 'ver:' + pagina).reduce((t, e) => t + +e[3], 0);
      const n = (ler(TOTAIS, {})[chavePagina] || 0) + pendentes((ler(ENVIO, {}).eventos) || [])
              + pendentes(Object.entries(ler(FILA, {})).map(([k, v]) => [...k.split('|'), v]));
      const el = selo(), texto = `👁 ${n.toLocaleString('pt-BR')} ${n === 1 ? 'visualização' : 'visualizações'}`;
      if (el.textContent !== texto) el.textContent = texto;
      const rodape = document.querySelector('.rodape'), rolagem = document.getElementById('rolagem');
      const pai = rolagem || rodape || document.querySelector('main, .app') || document.body;
      if (el.parentNode !== pai) pai.appendChild(el);
    }

    /* ---------- diagnóstico: abra qualquer página com ?contador=teste ---------- */
    async function testar() {
      const cx = document.createElement('div');
      cx.id = 'teste-contador';
      cx.style.cssText = 'position:fixed;left:12px;right:12px;top:12px;z-index:999;max-width:460px;margin:auto;padding:16px;border-radius:14px;background:#fff;color:#1c2421;border:3px solid #0f5f4d;font:14px/1.5 system-ui,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 8px 30px rgba(0,0,0,.35)';
      const dizer = t => { cx.textContent = 'Teste do contador\n\n' + t + '\n\n(toque para fechar)'; };
      cx.onclick = () => cx.remove();
      document.body.appendChild(cx);
      dizer('Enviando um registro de teste…');
      const ap = 'teste' + Date.now().toString(36);
      try {
        const r = await fetch(`${URL_BANCO}/rest/v1/rpc/metricas`, { method: 'POST',
          headers: { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p: { aparelho: ap, lote: ap + '-1', cidade: 'teste', eventos: [[hoje(), '_home', 'teste', 1]] } }) });
        const txt = await r.text();
        let j = null; try { j = JSON.parse(txt); } catch (e) {}
        if (r.ok && j?.ok) dizer('✅ O banco recebeu e gravou.\nProcure na tabela "metricas" a linha com recurso = teste (pode apagar depois).');
        else if (r.status === 404) dizer('❌ O banco não tem a função do contador.\nRode ferramentas/supabase-contador.sql no SQL Editor do Supabase (projeto ' + URL_BANCO + ').\n\nResposta 404: ' + txt.slice(0, 300));
        else dizer('❌ O banco recusou. Copie esta resposta e envie para quem cuida do app:\n' + r.status + ' ' + txt.slice(0, 400));
      } catch (e) {
        dizer('❌ Não deu para falar com o banco (sem internet, projeto pausado no Supabase ou bloqueador no navegador).\n' + e.message);
      }
    }
    if (q.get('contador') === 'teste') testar();

    /* ---------- cliques ---------- */
    document.addEventListener('click', ev => {
      try {
        const alvo = ev.target.closest && ev.target.closest('a[href], button, [data-k], .loja[data-slug], .story[data-slug], summary');
        if (!alvo || alvo.closest('.apr')) return;
        const href = alvo.getAttribute('href') || '';
        if (alvo.matches('.loja[data-slug], .story[data-slug]')) return contar('abrir', alvo.dataset.slug);
        if (/wa\.me|whatsapp\.com/.test(href)) {
          const numero = (href.match(/(?:wa\.me\/|phone=)(\d+)/) || [])[1];
          const daLoja = typeof LOJA !== 'undefined' && LOJA && String(LOJA.whatsapp || '').replace(/\D/g, '');
          return contar(!numero ? 'compartilhar-whatsapp' : numero === daLoja ? 'whatsapp' : 'whatsapp-equipe');
        }
        if (alvo.classList.contains('chip') && alvo.closest('#chips')) return contar('categoria:' + (alvo.dataset.c || alvo.dataset.k));
        if (alvo.dataset.k) return contar('icone:' + alvo.dataset.k);
        if (/google\.[^/]+\/maps|maps\.google|waze\./.test(href)) return contar('mapa');
        if (/instagram\.com/.test(href)) return contar('instagram');
        if (href.startsWith('tel:')) return contar('ligar');
        if (alvo.closest('.slider, .ads, #ads')) return contar('anuncio');
        contar('botao:' + (alvo.id || (typeof alvo.className === 'string' && alvo.className.split(' ')[0]) || alvo.tagName));
      } catch (e) {}
    }, true);
    let buscou = false;
    document.addEventListener('input', ev => { if (!buscou && ev.target.id === 'q' && ev.target.value.trim()) { buscou = true; contar('busca'); } }, true);

    /* ---------- início: envia o antigo, anota esta visita (1 por aparelho, por dia, por página) e mostra ---------- */
    enviar(false).catch(() => {});
    const vistos = ler(VISTOS, {}), dia = hoje();
    if (vistos.dia !== dia) { vistos.dia = dia; vistos.p = []; }
    if (!vistos.p.includes(chavePagina)) { vistos.p.push(chavePagina); gravar(VISTOS, vistos); contar('ver:' + pagina); }

    /* o rodapé de algumas páginas é montado depois (e remontado): acompanha, no máximo uma vez por quadro */
    let marcado = false;
    const conferir = () => { if (marcado) return; marcado = true; requestAnimationFrame(() => { marcado = false; try { mostrar(); } catch (e) {} }); };
    new MutationObserver(() => { const el = document.getElementById('visualizacoes'); if (!el || (el.parentNode.tagName === 'BODY' && document.querySelector('.rodape'))) conferir(); })
      .observe(document.documentElement, { childList: true, subtree: true });
    conferir();
  } catch (e) { console.warn('contador', e); }
})();
