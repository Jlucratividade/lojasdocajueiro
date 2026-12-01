Galeria.registrar(
{
  "id": "mm-artesanato",
  "nome": "MM Artesanato",
  "slogan": "Feito à Mão com Amor",
  "descricao": "Peças artesanais inspiradas na cultura potiguar: cerâmica, macramê, cestaria, crochê e muito mais, feitas à mão com carinho.",
  "categoria": "Artesanato",
  "icone": "caju",
  "tags": ["cerâmica", "crochê", "macramê", "palha", "lembrança"],
  "referencia": "Ao redor do Maior Cajueiro do Mundo, Pirangi do Norte",
  "endereco": "Maior Cajueiro do Mundo, Pirangi do Norte, Parnamirim - RN",
  "whatsapp": "5584999549734",
  "whatsappExibicao": "(84) 9954-9734",
  "instagram": "_maracassimiro_",
  "horario": {
    "seg": "08:00-17:00",
    "ter": "08:00-17:00",
    "qua": "08:00-17:00",
    "qui": "08:00-17:00",
    "sex": "08:00-17:00",
    "sab": "08:00-17:00",
    "dom": "08:00-16:00"
  },
  "recursos": {
    "radio": {
      "nome": "Rádio MM Artesanato",
      "streamUrl": "https://stream.zeno.fm/m4hz9b2nvf9uv",
      "descricao": "Clique no play para ouvir nossa programação musical enquanto conhece nossas peças."
    },
    "vitrine": {
      "sobretitulo": "Peças Exclusivas",
      "titulo": "Nossa Vitrine Artesanal",
      "produtos": [
        { "id": 1, "nome": "Caju Decorativo em Cerâmica Pintada à Mão", "descricao": "Escultura artesanal inspirada na cultura potiguar, modelada e pintada à mão com pigmentos terrosos e acabamento fosco.", "preco": 89.90, "categoria": "Cerâmica Artesanal", "icone": "caju" },
        { "id": 2, "nome": "Rede de Descanso com Varanda em Macramê", "descricao": "Tecida em algodão natural cru com varandas trançadas manualmente, ideal para varandas acolhedoras e áreas de descanso.", "preco": 240.00, "categoria": "Macramê & Tear", "icone": "rede" },
        { "id": 3, "nome": "Cesto Organizador em Palha de Carnaúba", "descricao": "Trançado artesanalmente com fibras naturais da região e detalhes em fio de algodão colorido. Leve, resistente e versátil.", "preco": 78.00, "categoria": "Cestaria Natural", "icone": "cesto" },
        { "id": 4, "nome": "Toalha de Mesa Redonda em Crochê Rendado", "descricao": "Confeccionada ponto a ponto em linha 100% algodão mercerizado na cor cru natural, trazendo charme clássico para sua mesa.", "preco": 155.00, "categoria": "Crochê Fino", "icone": "croche" },
        { "id": 5, "nome": "Bolsa Artesanal de Palha com Alça de Couro", "descricao": "Trançada à mão com acabamento interno em tecido de algodão cru e alças reforçadas para o dia a dia ou passeios ao ar livre.", "preco": 129.00, "categoria": "Moda Artesanal", "icone": "bolsa" },
        { "id": 6, "nome": "Luminária Rústica em Cabaça Esculpida", "descricao": "Peça única perfurada manualmente que projeta pontos de luz suaves e acolhedores no ambiente quando acesa.", "preco": 165.00, "categoria": "Iluminação", "icone": "luminaria" }
      ]
    },
    "bot": {
      "nome": "Assistente da MM",
      "saudacao": "Olá! Que bom ter você aqui 🌿 Posso falar sobre nossas peças, horário ou como chegar. Como posso ajudar?",
      "opcoes": [
        { "rotulo": "Ver produtos", "palavras": ["produto", "pecas", "preco", "valor", "quanto", "comprar", "vitrine"], "tipo": "vitrine" },
        { "rotulo": "Horário", "palavras": ["horario", "aberto", "abre", "fecha", "funcionamento"], "tipo": "horario" },
        { "rotulo": "Como chegar", "palavras": ["onde", "endereco", "local", "chegar", "fica", "mapa"], "tipo": "local" },
        { "rotulo": "Encomendas", "palavras": ["encomenda", "personalizado", "sob medida", "prazo"], "tipo": "texto", "resposta": "Fazemos encomendas e peças personalizadas! O prazo depende da peça — conte para a gente o que você imagina pelo WhatsApp." },
        { "rotulo": "Falar com a loja", "palavras": ["atendente", "humano", "whatsapp", "falar", "conversar"], "tipo": "whatsapp" }
      ],
      "respostaPadrao": "Não tenho essa resposta agora, mas a Mara pode te ajudar pessoalmente!"
    }
  }
}
);
