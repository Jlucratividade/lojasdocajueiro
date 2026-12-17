/* Avisos (notificações push): botão "Ativar avisos" / "Desativar avisos".
   Qualquer elemento com [data-avisos] vira o botão. Depois de montar a tela, chame AVISOS.atualizar().
   O endereço de cada aparelho é guardado no Worker da Cloudflare (cajueiro-push).
   Só aparece quando o aparelho suporta avisos. No iPhone, só depois de instalar o app na tela inicial. */
(function () {
  const WORKER = 'https://cajueiro-push.jlucratividade.workers.dev';
  const CHAVE_PUBLICA = 'BMfkct2MCDDOT36W1WlzN3lTqh7C16XQFSc0be3eTjoyRXKCkrGF92a3-3GYTKQ-g18iDPoFCz5lH9RzA2jUMkQ';   // chave VAPID pública (pode ficar à vista)

  const ua = navigator.userAgent;
  const seguro = location.protocol === 'https:';
  const suporta = seguro && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const bloqueadoNoIos = ios && !instalado;   // iPhone só aceita avisos com o app instalado

  const estilo = document.createElement('style');
  estilo.textContent = '[data-avisos][hidden]{display:none!important}';   // ".menu a{display:block}" ignora o hidden
  document.head.appendChild(estilo);

  const paraBytes = b64 => {
    const s = (b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(s), c => c.charCodeAt(0));
  };
  const inscricaoAtual = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();

  async function atualizar() {
    const itens = document.querySelectorAll('[data-avisos]');
    if (!suporta || bloqueadoNoIos) { itens.forEach(e => e.hidden = true); return; }
    let ligado = false;
    try { ligado = !!(await inscricaoAtual()) && Notification.permission === 'granted'; } catch (e) {}
    itens.forEach(e => { e.hidden = false; e.textContent = ligado ? 'Desativar avisos' : 'Ativar avisos'; e.dataset.ligado = ligado ? '1' : ''; });
  }

  async function ativar() {
    const permissao = await Notification.requestPermission();
    if (permissao !== 'granted') {
      alert('Os avisos estão bloqueados neste aparelho. Para ativar, libere as notificações deste site nas configurações do navegador.');
      return;
    }
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: paraBytes(CHAVE_PUBLICA) });
    const r = await fetch(WORKER + '/inscrever', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub.toJSON())
    });
    if (!r.ok) { await sub.unsubscribe(); throw new Error('Worker respondeu ' + r.status); }
    alert('Avisos ativados! Você vai receber as novidades da Galeria.');
  }

  async function desativar() {
    const sub = await inscricaoAtual();
    if (sub) {
      fetch(WORKER + '/cancelar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint })
      }).catch(() => {});
      await sub.unsubscribe();
    }
    alert('Avisos desativados.');
  }

  let ocupado = false;
  document.addEventListener('click', async e => {
    const el = e.target.closest('[data-avisos]');
    if (!el) return;
    e.preventDefault();
    if (ocupado) return;
    ocupado = true;
    try { await (el.dataset.ligado ? desativar() : ativar()); }
    catch (err) { console.error('Avisos:', err); alert('Não foi possível mudar os avisos agora. Tente de novo em instantes.'); }
    ocupado = false;
    atualizar();
  });

  window.AVISOS = { atualizar };
  atualizar();
})();
