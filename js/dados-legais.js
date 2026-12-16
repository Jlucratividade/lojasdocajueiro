(async function carregarDadosLegais() {
  try {
    const resposta = await fetch('dados-legais.json?v=' + Date.now());
    if (!resposta.ok) throw new Error('Não foi possível carregar dados-legais.json');
    const dados = await resposta.json();

    document.querySelectorAll('[data-campo]').forEach((elemento) => {
      const chave = elemento.getAttribute('data-campo');
      const valor = dados[chave];

      if (valor !== undefined && valor !== null && String(valor).trim() !== '') {
        // Se já foi preenchido (não começa mais com PREENCHER), troca o <mark> por texto limpo
        if (elemento.tagName === 'MARK' && !String(valor).trim().startsWith('PREENCHER')) {
          const span = document.createElement('span');
          span.textContent = valor;
          elemento.replaceWith(span);
        } else {
          elemento.textContent = valor;
        }
      }
    });
  } catch (erro) {
    console.warn('Aviso ao carregar dados-legais.json (se estiver abrindo via file://, rode em um servidor local ou hospedagem):', erro);
  }
})();