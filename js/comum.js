/* Utilidades compartilhadas: escape de HTML, moeda, WhatsApp, horário de funcionamento e ilustrações */
/* Dados das lojas: arquivos data/lojas/*.js chamam Galeria.registrar({...}).
   Carregados por <script>, funcionam abrindo o HTML direto (file://) e no GitHub Pages. */
const Galeria = {
  ids: [],
  lojas: {},
  config: { atualizacaoHoras: 24, listaGratisMaxProdutos: 5, fusoHorario: 'America/Fortaleza' },
  planos: { secoes: [], recursos: {} },
  contratos: {},
  registrar(loja) { if (loja && loja.id) Galeria.lojas[loja.id] = loja; },

  /* ---------- Atualização dos dados a cada N horas ----------
     Os arquivos de dados são pedidos com "?v=<carimbo>". O carimbo só muda quando passa o prazo
     (config.atualizacaoHoras) ou quando o lojista clica em "ver minha loja agora". Enquanto o carimbo for o
     mesmo, o navegador e o service worker reaproveitam a cópia guardada. */
  _carimbo: null,
  carimbo() {
    if (Galeria._carimbo) return Galeria._carimbo;
    const CH = 'galeria_dados_v';
    const prazo = (Number(Galeria.config.atualizacaoHoras) || 24) * 3600 * 1000;
    const agora = Date.now();
    let ultimo = 0;
    const forcar = new URLSearchParams(location.search).get('agora') === '1';
    try { ultimo = Number(localStorage.getItem(CH)) || 0; } catch (_) {}
    if (forcar || !ultimo || agora - ultimo > prazo || ultimo > agora) {
      ultimo = agora;
      try { localStorage.setItem(CH, String(ultimo)); } catch (_) { ultimo = Math.floor(agora / prazo) * prazo; }
      if (forcar) { // tira ?agora=1 do endereço para não forçar de novo a cada abertura
        const p = new URLSearchParams(location.search); p.delete('agora');
        history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash);
      }
    }
    return (Galeria._carimbo = ultimo);
  },
  /* Botão "ver minha loja agora": apaga o carimbo e recarrega, buscando tudo de novo */
  atualizarAgora() {
    try { localStorage.removeItem('galeria_dados_v'); } catch (_) {}
    location.reload();
  },

  _script(src, versionar) {
    const url = versionar ? `${src}?v=${Galeria.carimbo()}` : src;
    return new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = url; s.onload = ok; s.onerror = () => falha(new Error('Falha ao carregar ' + src));
      document.head.appendChild(s);
    });
  },

  /* Carrega config (sem versão), depois planos, contratos e índice (com versão) */
  async carregarBase() {
    try { await Galeria._script('data/config.js', false); } catch (_) { /* usa o padrão */ }
    await Promise.all([
      Galeria._script('data/planos.js', true).catch(() => {}),
      Galeria._script('data/contratos.js', true).catch(() => {}),
      Galeria._script('data/lojas/index.js', true)
    ]);
    return Galeria.ids;
  },
  async carregarIndice() { return Galeria.carregarBase(); },
  async carregarLoja(id) {
    if (!Galeria.lojas[id]) await Galeria._script(`data/lojas/${encodeURIComponent(id)}.js`, true);
    return Galeria.lojas[id];
  },

  /* ---------- Quais recursos aparecem para o visitante ---------- */
  hoje() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: Galeria.config.fusoHorario || 'America/Fortaleza' }).format(new Date()); // AAAA-MM-DD
  },
  contratoValido(loja, recurso) {
    const validade = (Galeria.contratos[loja.id] || {})[recurso];
    return !!validade && String(validade) >= Galeria.hoje();
  },
  /* Liberado = grátis OU contrato válido (e os recursos exigidos também liberados) */
  liberado(loja, recurso) {
    const def = Galeria.planos.recursos[recurso];
    if (!def) return false;
    if (!def.gratuito && !Galeria.contratoValido(loja, recurso)) return false;
    return (def.requer || []).every(r => Galeria.liberado(loja, r));
  },
  /* O que a loja precisa ter cadastrado para o recurso fazer sentido */
  temConteudo(loja, recurso) {
    const r = loja.recursos || {}, prods = loja.produtos || [];
    switch (recurso) {
      case 'fachada': return !!loja.capa;
      case 'lista': case 'catalogo': case 'carrinho': return prods.length > 0;
      case 'vitrine': return prods.some(p => p.imagem || p.icone);
      case 'radio': return !!(r.radio && r.radio.streamUrl);
      case 'telegram': return !!(r.telegram && r.telegram.url);
      case 'fotos': return Array.isArray(r.fotos) && r.fotos.length > 0;
      default: return true;
    }
  },
  /* Aparece de fato na página: liberado + conteúdo + não substituído por outro recurso liberado */
  disponivel(loja, recurso) {
    const def = Galeria.planos.recursos[recurso];
    if (!def || !Galeria.liberado(loja, recurso) || !Galeria.temConteudo(loja, recurso)) return false;
    if (def.substituidoPor && Galeria.disponivel(loja, def.substituidoPor)) return false;
    return true;
  }
};

const Util = {
  esc(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  brl(valor) {
    return (Number(valor) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  },

  param(nome) {
    return new URLSearchParams(location.search).get(nome);
  },

  async json(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  },

  // Aceita só dígitos (DDI+DDD+número). Ex.: 5584999549734
  somenteDigitos(v) { return String(v || '').replace(/\D/g, ''); },

  linkWhatsApp(numero, mensagem) {
    const n = Util.somenteDigitos(numero);
    if (!n) return '#';
    return `https://wa.me/${n}` + (mensagem ? `?text=${encodeURIComponent(mensagem)}` : '');
  },

  linkInstagram(handle) {
    const h = String(handle || '').replace(/^@/, '').replace(/[^\w.]/g, '');
    return h ? `https://instagram.com/${h}` : '#';
  },

  linkMapa(loja) {
    if (loja.mapaUrl) return loja.mapaUrl;
    const q = loja.endereco || `${loja.nome}, Pirangi do Norte, Parnamirim - RN`;
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  },

  /* Imagens do Cloudinary: pede uma versão menor/otimizada (formato e qualidade automáticos).
     Outras URLs passam sem alteração. Em caso de erro, use o 'onerror' com a URL original. */
  otimizar(url, largura) {
    const u = String(url || '');
    const m = u.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/);
    return m ? `${m[1]}f_auto,q_auto,w_${largura || 800}/${m[2]}` : u;
  },

  semAcento(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s]/g, ' ');
  },

  /* ---------- Horário de funcionamento ----------
     Formato: { "seg": "08:00-12:00,14:00-18:00", "dom": "fechado", ... }
     Chaves: dom, seg, ter, qua, qui, sex, sab. Fuso fixo: Rio Grande do Norte (UTC-3). */
  DIAS: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'],
  NOMES_DIAS: { dom: 'Domingo', seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado' },

  agoraRN() {
    const partes = new Intl.DateTimeFormat('en-US', {
      timeZone: Galeria.config.fusoHorario || 'America/Fortaleza', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date());
    const get = t => partes.find(p => p.type === t).value;
    const mapa = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return { dia: mapa[get('weekday')], minutos: Number(get('hour')) * 60 + Number(get('minute')) };
  },

  intervalos(texto) {
    if (!texto || /fechad/i.test(texto)) return [];
    return String(texto).split(',').map(p => {
      const m = p.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
      return m ? [Number(m[1]) * 60 + Number(m[2]), Number(m[3]) * 60 + Number(m[4])] : null;
    }).filter(Boolean);
  },

  hhmm(min) {
    return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
  },

  /* Retorna { aberto: bool, texto: '...' } ou null se a loja não informou horário */
  statusLoja(horario) {
    if (!horario) return null;
    const { dia, minutos } = Util.agoraRN();
    const hoje = Util.intervalos(horario[Util.DIAS[dia]]);
    for (const [ini, fim] of hoje) {
      if (minutos >= ini && minutos < fim) return { aberto: true, texto: `Aberto agora • fecha às ${Util.hhmm(fim)}` };
    }
    const proximo = hoje.find(([ini]) => ini > minutos);
    if (proximo) return { aberto: false, texto: `Fechado • abre hoje às ${Util.hhmm(proximo[0])}` };
    for (let i = 1; i <= 7; i++) {
      const d = (dia + i) % 7;
      const iv = Util.intervalos(horario[Util.DIAS[d]]);
      if (iv.length) {
        const quando = i === 1 ? 'amanhã' : Util.NOMES_DIAS[Util.DIAS[d]].toLowerCase();
        return { aberto: false, texto: `Fechado • abre ${quando} às ${Util.hhmm(iv[0][0])}` };
      }
    }
    return { aberto: false, texto: 'Fechado' };
  },

  /* ---------- Ilustrações padrão (SVG embutido) para quem ainda não tem foto ---------- */
  ilustracao(chave) {
    const fundo = '<rect width="300" height="300" rx="28" fill="#efe6d5"/>';
    const desenhos = {
      caju: `<circle cx="150" cy="150" r="105" fill="#e2d4bc" opacity=".6"/><path d="M70 65 L230 45" stroke="#5C3A21" stroke-width="7" stroke-linecap="round"/><path d="M105 58 Q88 30 120 35 Q128 50 105 58Z" fill="#6B8E6E"/><path d="M195 48 Q218 22 210 55 Q190 60 195 48Z" fill="#6B8E6E"/><path d="M150 82 C110 82,95 148,108 185 C118 212,182 212,192 185 C205 148,190 82,150 82Z" fill="#c89d54"/><path d="M150 82 C125 82,112 138,120 178 C126 198,158 202,165 182 C160 138,163 92,150 82Z" fill="#6B8E6E" opacity=".75"/><path d="M110 165 C120 205,180 205,190 165 C182 195,118 195,110 165Z" fill="#C26D4A" opacity=".85"/><path d="M138 203 C124 220,130 255,154 258 C170 258,174 240,160 232 C148 225,158 212,162 203Z" fill="#4a4e54"/>`,
      rede: `<circle cx="150" cy="150" r="105" fill="#e6d7c3" opacity=".7"/><path d="M40 85 Q150 220 260 85 Q150 175 40 85Z" fill="#f9f6f0" stroke="#5C3A21" stroke-width="4"/><path d="M65 110 Q150 215 235 110" fill="none" stroke="#C26D4A" stroke-width="3" stroke-dasharray="6 4"/><path d="M85 130V185M110 152V210M135 168V225M165 168V225M190 152V210M215 130V185" stroke="#8c5a36" stroke-width="2.5" stroke-linecap="round"/><circle cx="40" cy="85" r="8" fill="none" stroke="#5C3A21" stroke-width="4"/><circle cx="260" cy="85" r="8" fill="none" stroke="#5C3A21" stroke-width="4"/>`,
      cesto: `<circle cx="150" cy="155" r="105" fill="#d9e0ce" opacity=".7"/><path d="M85 125 L100 225 Q150 240 200 225 L215 125Z" fill="#d8b46c" stroke="#5C3A21" stroke-width="4" stroke-linejoin="round"/><ellipse cx="150" cy="125" rx="65" ry="16" fill="#bfa05a" stroke="#5C3A21" stroke-width="4"/><path d="M90 158 Q150 172 210 158" fill="none" stroke="#C26D4A" stroke-width="6"/><path d="M95 190 Q150 204 205 190" fill="none" stroke="#6B8E6E" stroke-width="6"/>`,
      croche: `<circle cx="150" cy="150" r="98" fill="#fbf9f5" stroke="#8c5a36" stroke-width="3" stroke-dasharray="8 6"/><circle cx="150" cy="150" r="76" fill="none" stroke="#6B8E6E" stroke-width="3" stroke-dasharray="4 6"/><circle cx="150" cy="150" r="52" fill="none" stroke="#C26D4A" stroke-width="2.5" stroke-dasharray="6 4"/><circle cx="150" cy="150" r="24" fill="#efe6d5" stroke="#5C3A21" stroke-width="2.5"/>`,
      bolsa: `<circle cx="150" cy="155" r="105" fill="#e2d4bc" opacity=".65"/><path d="M110 120 C110 62,190 62,190 120" fill="none" stroke="#5C3A21" stroke-width="9" stroke-linecap="round"/><path d="M72 120 L228 120 L206 232 Q150 244 94 232Z" fill="#d8b46c" stroke="#5C3A21" stroke-width="4" stroke-linejoin="round"/><circle cx="150" cy="168" r="18" fill="#C26D4A" opacity=".85"/><circle cx="122" cy="176" r="12" fill="#6B8E6E" opacity=".85"/><circle cx="178" cy="176" r="12" fill="#f4efe6" stroke="#5C3A21" stroke-width="2"/>`,
      luminaria: `<rect width="300" height="300" rx="28" fill="#4a301d"/><circle cx="150" cy="165" r="95" fill="#c89d54" opacity=".22"/><rect x="115" y="235" width="70" height="16" rx="6" fill="#8c5a36"/><path d="M150 65 C128 65,125 98,112 122 C92 155,95 215,150 235 C205 215,208 155,188 122 C175 98,172 65,150 65Z" fill="#C26D4A"/><g fill="#fff3c4"><circle cx="150" cy="165" r="14"/><circle cx="128" cy="145" r="7"/><circle cx="172" cy="145" r="7"/><circle cx="125" cy="182" r="8"/><circle cx="175" cy="182" r="8"/><circle cx="150" cy="198" r="7"/><circle cx="150" cy="128" r="6"/></g>`,
      doce: `<circle cx="150" cy="155" r="105" fill="#f1d9c4" opacity=".7"/><ellipse cx="150" cy="205" rx="78" ry="16" fill="#e8dfd1" stroke="#5C3A21" stroke-width="3"/><path d="M82 200 Q82 120 150 112 Q218 120 218 200Z" fill="#C26D4A"/><path d="M92 150 Q110 168 128 150 Q146 170 164 150 Q182 168 206 150 Q200 125 150 118 Q100 125 92 150Z" fill="#f4efe6"/><circle cx="150" cy="100" r="12" fill="#b3314a"/><path d="M150 88 Q156 76 166 74" stroke="#527055" stroke-width="3" fill="none" stroke-linecap="round"/>`,
      loja: `<circle cx="150" cy="150" r="105" fill="#e2d4bc" opacity=".6"/><path d="M60 120 L80 70 H220 L240 120Z" fill="#C26D4A" stroke="#5C3A21" stroke-width="4" stroke-linejoin="round"/><path d="M60 120 Q75 146 90 120 Q105 146 120 120 Q135 146 150 120 Q165 146 180 120 Q195 146 210 120 Q225 146 240 120" fill="#f4efe6" stroke="#5C3A21" stroke-width="3"/><rect x="72" y="136" width="156" height="94" fill="#f9f6f0" stroke="#5C3A21" stroke-width="4"/><rect x="126" y="172" width="48" height="58" fill="#8c5a36"/><rect x="86" y="150" width="30" height="30" fill="#c89d54" opacity=".7"/><rect x="184" y="150" width="30" height="30" fill="#c89d54" opacity=".7"/>`
    };
    const corpo = desenhos[chave] || desenhos.loja;
    const comFundo = chave === 'luminaria' ? '' : fundo;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">${comFundo}${corpo}</svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  },

  /* Ícones SVG reutilizáveis */
  icones: {
    whatsapp: '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824z"/></svg>',
    instagram: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"></line></svg>',
    pin: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>'
  }
};

/* Caju decorativo (emblema da galeria) */
Util.emblemaCaju = `<svg viewBox="0 0 100 100" class="w-full h-full"><path d="M15 22 L85 12" stroke="#5c3a21" stroke-width="4" stroke-linecap="round"/><path d="M50 17 L50 28" stroke="#8c5a36" stroke-width="2.5" stroke-dasharray="2 2"/><path d="M28 19 Q20 8 34 10 Q38 16 28 19Z" fill="#6b7a54"/><path d="M72 14 Q82 4 78 18 Q70 20 72 14Z" fill="#6b7a54"/><path d="M50 28 C36 28,30 52,34 65 C37 74,63 74,66 65 C70 52,64 28,50 28Z" fill="#c89d54"/><path d="M50 28 C41 28,36 48,39 62 C41 69,53 71,56 64 C54 48,55 32,50 28Z" fill="#8fa362" opacity=".75"/><path d="M35 58 C38 72,62 72,65 58 C63 68,37 68,35 58Z" fill="#b85d3b" opacity=".8"/><path d="M45 71 C40 77,42 89,51 90 C57 90,58 84,53 81 C49 79,53 74,54 71Z" fill="#4a4e54"/></svg>`;
