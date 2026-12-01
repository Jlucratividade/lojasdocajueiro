// Paleta e fontes compartilhadas por todas as páginas (carregar depois do script do Tailwind CDN)
tailwind.config = {
  theme: {
    extend: {
      colors: {
        papel: '#f4efe6', papelEscuro: '#e8dfd1',
        marrom: '#5C3A21', marromClaro: '#8c5a36',
        salvia: '#6B8E6E', salviaEscuro: '#527055',
        mostarda: '#c89d54', terracota: '#C26D4A'
      },
      fontFamily: {
        artesanal: ['"Caveat"', 'cursive'],
        serifa: ['"Lora"', 'serif'],
        corpo: ['"Nunito"', 'sans-serif']
      }
    }
  }
};
