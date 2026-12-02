/* CATÁLOGO DE RECURSOS: o que é grátis e o que é pago.
   - gratuito: true  → toda loja tem, sem contrato.
   - gratuito: false → só aparece enquanto houver contrato válido em data/contratos.js.
   - requer          → recursos que também precisam estar liberados (ex.: o carrinho precisa do catálogo).
   - substituidoPor  → este recurso some quando o indicado estiver liberado (a lista grátis dá lugar ao catálogo).
   - selo            → emoji do selo exibido no cartão da loja na página inicial (opcional).
   - preco / dias    → PROVISÓRIOS, usados futuramente pelo painel de contratação (não aparecem para o visitante). */
Galeria.planos = {
  secoes: [
    { id: 'presenca',     nome: 'Presença' },
    { id: 'produtos',     nome: 'Produtos e vendas' },
    { id: 'atendimento',  nome: 'Atendimento' },
    { id: 'comunicacao',  nome: 'Comunicação e divulgação' }
  ],
  recursos: {
    // ---- Presença (grátis) ----
    fachada:  { secao: 'presenca', nome: 'Foto da fachada',            gratuito: true,  descricao: 'Imagem de destaque da loja (campo "capa").' },
    info:     { secao: 'presenca', nome: 'Horário, mapa e referência', gratuito: true,  descricao: 'Horário, "aberto agora", endereço, Google Maps e WhatsApp.' },

    // ---- Produtos e vendas ----
    lista:    { secao: 'produtos', nome: 'Lista de produtos',          gratuito: true,  substituidoPor: 'catalogo', descricao: 'Nome e preço de alguns produtos, sem imagens.' },
    catalogo: { secao: 'produtos', nome: 'Catálogo completo',          gratuito: false, selo: '🛍️', preco: 19, dias: 30, descricao: 'Todos os produtos, com imagens, categorias e busca.' },
    vitrine:  { secao: 'produtos', nome: 'Vitrine (slides)',           gratuito: false, selo: '🖼️', preco: 15, dias: 30, descricao: 'Carrossel de imagens dos produtos em destaque.' },
    carrinho: { secao: 'produtos', nome: 'Carrinho de compras',        gratuito: false, selo: '🛒', preco: 19, dias: 30, requer: ['catalogo'], descricao: 'O cliente monta o pedido e envia pronto pelo WhatsApp.' },
    fotos:    { secao: 'produtos', nome: 'Galeria de fotos do espaço', gratuito: false, preco: 9,  dias: 30, descricao: 'Fotos do ambiente, com ampliação.' },

    // ---- Atendimento ----
    bot:      { secao: 'atendimento', nome: 'Atendimento automático (bot)', gratuito: false, selo: '💬', preco: 19, dias: 30, descricao: 'Responde horário, localização e dúvidas frequentes.' },

    // ---- Comunicação e divulgação ----
    radio:    { secao: 'comunicacao', nome: 'WebRádio da loja',        gratuito: false, selo: '📻', preco: 15, dias: 30, descricao: 'Player de rádio ao vivo na página da loja.' },
    telegram: { secao: 'comunicacao', nome: 'Canal no Telegram',       gratuito: false, selo: '✈️', preco: 15, dias: 30, descricao: 'Botão para o canal da loja (e, no futuro, publicação diária automática).' }
  }
};
