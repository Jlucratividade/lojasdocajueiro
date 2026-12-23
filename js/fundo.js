/* Foto de fundo do app. Escolhe a versão pela tela (em pé ou deitada), baixa SÓ NA PRIMEIRA VEZ
   e guarda no aparelho. Trocou a foto? Troque o endereço aqui (no Cloudinary ele muda sozinho). */
(function () {
  const FOTOS = {
    emPe:    'https://res.cloudinary.com/db4i3tch0/image/upload/v1798036682/app/imagem-720x1280_dvaopy.webp',
    deitada: 'https://res.cloudinary.com/db4i3tch0/image/upload/v1798036682/app/imagem-1920x1080_g5wivb.webp'
  };
  const COFRE = 'fundo-cajueiro-v1';        // fora do prefixo "cajueiro-": o sw.js não apaga ao atualizar o app
  const tela = matchMedia('(orientation: landscape)');
  const prontas = {};

  const pintar = src => document.documentElement.style.setProperty('--foto-fundo', `url("${src}")`);

  async function endereco(url) {
    if (!window.caches) return url;                       // sem cofre (ex.: http sem segurança): usa o cache do navegador
    try {
      const cofre = await caches.open(COFRE);
      let r = await cofre.match(url);
      if (!r) {
        const nova = await fetch(url, { mode: 'cors', credentials: 'omit' });
        if (!nova.ok) return url;
        await cofre.put(url, nova.clone());
        for (const k of await cofre.keys())               // fotos antigas saem do aparelho
          if (!Object.values(FOTOS).includes(k.url)) await cofre.delete(k);
        r = nova;
      }
      return URL.createObjectURL(await r.blob());
    } catch (e) { return url; }
  }

  async function aplicar() {
    const url = tela.matches ? FOTOS.deitada : FOTOS.emPe;
    const src = await (prontas[url] ||= endereco(url));
    if (url === (tela.matches ? FOTOS.deitada : FOTOS.emPe)) pintar(src);
  }
  if (tela.addEventListener) tela.addEventListener('change', aplicar);
  aplicar();
})();
