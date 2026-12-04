/* Player de WebRádio reutilizável: usado na página da loja (recurso "radio") e na home (rádio da Galeria).
   montarRadio(elemento, { nome, streamUrl, descricao })  — sem streamUrl, mostra o player desativado ("em breve"). */
function montarRadio(el, cfg) {
  const nomeRadio = cfg.nome || 'WebRádio';
  const emBreve = !cfg.streamUrl;
  el.className = 'bg-marrom text-papel rounded-3xl p-5 sm:p-7 sombra-quente relative overflow-hidden';
  el.setAttribute('aria-label', 'Player da WebRádio');
  el.innerHTML = `
    <div class="absolute -right-8 -bottom-8 w-40 h-40 rounded-full bg-mostarda/10 pointer-events-none"></div>
    <div class="flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
      <div class="flex items-center gap-4 sm:gap-5 w-full md:w-auto">
        <button id="radio-play" type="button" aria-label="Tocar ou pausar a rádio" ${emBreve ? 'disabled' : ''}
          class="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-mostarda hover:bg-amber-500 text-marrom flex items-center justify-center shadow-lg transition-transform active:scale-95 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed">
          <svg id="radio-ico-play" class="w-8 h-8 sm:w-10 sm:h-10 ml-1 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
          <svg id="radio-ico-pause" class="w-8 h-8 sm:w-10 sm:h-10 hidden fill-current" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
        </button>
        <div class="flex-grow">
          <div class="flex items-center gap-2.5 mb-1">
            <span id="radio-badge" class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-papel/15 text-papel/80">
              <span class="w-2 h-2 rounded-full bg-mostarda"></span><span id="radio-badge-txt">${emBreve ? 'Em breve' : 'Rádio Online'}</span>
            </span>
            <div id="radio-eq" class="flex items-end gap-1 h-6 px-1" aria-hidden="true">
              <div class="barra-eq"></div><div class="barra-eq"></div><div class="barra-eq"></div><div class="barra-eq"></div><div class="barra-eq"></div>
            </div>
          </div>
          <h2 class="font-serifa text-xl sm:text-2xl font-semibold">${Util.esc(nomeRadio)}</h2>
          <p id="radio-status" class="text-xs sm:text-sm text-papel/80 mt-0.5" aria-live="polite">
            ${Util.esc(emBreve ? 'Nossa rádio entra no ar em breve.' : (cfg.descricao || 'Clique no play e curta a programação.'))}
          </p>
        </div>
      </div>
      <div class="flex items-center justify-center md:justify-end w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-papel/15 ${emBreve ? 'hidden' : ''}">
        <div class="flex items-center gap-2.5 bg-black/20 px-4 py-2.5 rounded-2xl">
          <button id="radio-mute" type="button" aria-label="Silenciar" class="text-papel/90 hover:text-mostarda transition-colors">
            <svg class="w-5 h-5 fill-current" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
          </button>
          <input id="radio-vol" type="range" min="0" max="1" step="0.05" value="0.85" aria-label="Volume da rádio" class="w-28 sm:w-32">
        </div>
      </div>
    </div>
    <audio id="radio-audio" preload="none"></audio>`;
  if (emBreve) return;

  const $ = id => el.querySelector('#' + id);
  const audio = $('radio-audio'), vol = $('radio-vol');
  let tocando = false;

  function visual(ativo, msg) {
    tocando = ativo;
    $('radio-ico-play').classList.toggle('hidden', ativo);
    $('radio-ico-pause').classList.toggle('hidden', !ativo);
    $('radio-eq').classList.toggle('tocando', ativo);
    const badge = $('radio-badge');
    badge.classList.toggle('bg-terracota', ativo);
    badge.classList.toggle('text-white', ativo);
    badge.classList.toggle('bg-papel/15', !ativo);
    $('radio-badge-txt').textContent = ativo ? 'Ao vivo' : 'Rádio Online';
    if (msg) $('radio-status').textContent = msg;
  }

  $('radio-play').addEventListener('click', () => {
    if (tocando) {
      audio.pause(); audio.removeAttribute('src'); audio.load();
      visual(false, 'Transmissão pausada. Clique no play para voltar a ouvir.');
      return;
    }
    $('radio-status').textContent = 'Conectando à rádio...';
    audio.src = cfg.streamUrl;
    audio.volume = Number(vol.value);
    audio.play().then(() => visual(true, `Ouvindo ${nomeRadio} ao vivo!`))
      .catch(() => visual(false, 'Não foi possível conectar agora. Tente novamente em instantes.'));
  });
  audio.addEventListener('error', () => { if (audio.getAttribute('src')) visual(false, 'A rádio está indisponível no momento.'); });
  vol.addEventListener('input', () => { audio.volume = Number(vol.value); });
  $('radio-mute').addEventListener('click', () => {
    if (Number(vol.value) > 0) { vol.dataset.prev = vol.value; vol.value = 0; }
    else vol.value = vol.dataset.prev || 0.85;
    vol.dispatchEvent(new Event('input'));
  });
}
