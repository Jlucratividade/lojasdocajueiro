/* CONTRATOS: quais recursos pagos cada loja tem liberados e até quando.
   Formato:  "id-da-loja": { "recurso": "AAAA-MM-DD" }   (válido até o fim desse dia, horário do RN)
   Este arquivo será reescrito automaticamente pelo GAS no futuro: mantenha-o apenas com os dados abaixo.
   Os valores atuais são de TESTE. */
Galeria.contratos = {
  "mm-artesanato": {
    "catalogo": "2027-12-31",
    "vitrine":  "2027-12-31",
    "carrinho": "2027-12-31",
    "fotos":    "2027-12-31",
    "bot":      "2027-12-31",
    "radio":    "2027-12-31",
    "telegram": "2027-12-31"
  },
  "doces-do-cajueiro": {
    "bot": "2027-12-31"
  }
};
