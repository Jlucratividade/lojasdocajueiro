Galeria.registrar(
{
  "id": "doces-do-cajueiro",
  "nome": "Doces do Cajueiro (EXEMPLO)",
  "slogan": "O sabor do caju em cada colherada",
  "descricao": "Loja fictícia de exemplo: doces, cajuína e castanhas. Use este arquivo como modelo para lojas com vitrine e atendimento, mas sem rádio.",
  "categoria": "Sabores",
  "icone": "doce",
  "tags": ["doce", "cajuína", "castanha", "presente"],
  "referencia": "Em frente à entrada principal do Cajueiro",
  "whatsapp": "5584900000000",
  "whatsappExibicao": "(84) 9000-0000",
  "instagram": "docesdocajueiro",
  "horario": {
    "seg": "09:00-12:00,13:30-17:30",
    "ter": "09:00-12:00,13:30-17:30",
    "qua": "09:00-12:00,13:30-17:30",
    "qui": "09:00-12:00,13:30-17:30",
    "sex": "09:00-12:00,13:30-17:30",
    "sab": "09:00-17:00",
    "dom": "fechado"
  },
  "recursos": {
    "vitrine": {
      "sobretitulo": "Para levar na mala",
      "titulo": "Nossos Doces",
      "produtos": [
        { "nome": "Doce de Caju em Calda (pote 400g)", "descricao": "Caju inteiro cozido lentamente em calda de cravo e canela.", "preco": 24.00, "categoria": "Doces", "icone": "doce" },
        { "nome": "Cajuína Tradicional (garrafa 500ml)", "descricao": "Suco clarificado de caju, dourado e levemente adocicado.", "preco": 18.50, "categoria": "Bebidas", "icone": "doce" },
        { "nome": "Castanha Caramelizada (pacote 200g)", "descricao": "Castanhas selecionadas com cobertura crocante de rapadura.", "preco": 29.90, "categoria": "Castanhas", "icone": "caju" }
      ]
    },
    "bot": {
      "nome": "Atendimento Doces",
      "opcoes": [
        { "rotulo": "Cardápio", "palavras": ["doce", "cardapio", "produto", "preco", "valor"], "tipo": "vitrine" },
        { "rotulo": "Horário", "palavras": ["horario", "aberto", "abre", "fecha"], "tipo": "horario" },
        { "rotulo": "Envio para presente", "palavras": ["presente", "envio", "enviar", "correios", "embalagem"], "tipo": "texto", "resposta": "Montamos kits de presente e despachamos para todo o Brasil. Chame a gente no WhatsApp para combinar!" },
        { "rotulo": "Falar com a loja", "palavras": ["atendente", "whatsapp", "falar"], "tipo": "whatsapp" }
      ]
    }
  }
}
);
