# Endereços das lojas: público × operacional

Cada loja tem **dois endereços**, com funções diferentes:

| | Público (SEO) | Operacional (navegação) |
|---|---|---|
| Formato | `/parceiro/mm-artesanato/` | `/parceiro?p=mm-artesanato` |
| Arquivo | `parceiro/mm-artesanato/index.html` (gerado) | `parceiro.html` (um só, para todas as lojas) |
| O que é | Página com o conteúdo da loja **já no HTML**: nome, descrição, endereço, horários, itens do catálogo, dados estruturados | A loja interativa: catálogo, carrinho, loja virtual, atendente, webrádio... |
| Google | **Indexa** (canônica, está no `sitemap.xml`) | Aponta para a pública com `rel="canonical"`; não duplica |
| Quem usa | Quem vem do Google, de compartilhamentos e do sitemap | Todos os botões e links internos do site |

Outras páginas da loja: `/parceiro?p=mm-artesanato&pagina=catalogo` (também `carrinho`, `sobre`, `webradio`, `loja`, `links`, `bot`).
O endereço antigo `parceiro.html?parceiro=mm-artesanato&pagina=index` ainda funciona.

## Regras que esta arquitetura segue

1. **Sem redirecionamento** entre os dois. Quem abre a página pública fica nela; os botões levam à operacional.
2. **Sem conteúdo duplicado.** A operacional (página inicial da loja) declara `canonical` = pública. As demais páginas operacionais (catálogo, carrinho...) saem do índice com `noindex, follow`. Só a pública vai no `sitemap.xml`.
3. **Compartilhar** (botão Compartilhar/Copiar) usa o endereço público, que tem foto e descrição da loja na prévia do WhatsApp.

## Como as páginas públicas são criadas

O GitHub Pages só serve arquivos prontos (não reescreve endereços). Por isso `ferramentas/gerar_paginas.py` cria uma pasta com `index.html` por loja a partir do `loja.json` (formato que funciona em qualquer hospedagem estática, sem depender de o servidor aceitar endereço sem `.html`):

```
python3 ferramentas/gerar_paginas.py              # gera/atualiza parceiro/*/index.html, sitemap.xml e robots.txt
python3 ferramentas/gerar_paginas.py --verificar  # só confere; sai com 1 se algo estiver desatualizado
```

- **Loja nova:** crie `parceiros/<nome>/loja.json` e rode o gerador (ou deixe o GitHub fazer, abaixo).
- **Sem página pública para uma loja:** `"publicar": false` no `loja.json`.
- **Automático:** `.github/workflows/gerar-paginas.yml` roda sozinho quando um `loja.json` é editado (inclusive pelo lápis do GitHub) e uma vez por dia, porque os contratos vencem por data e a página pública só mostra o que está vigente. Só faz commit quando algo muda. Em *Settings › Actions › General › Workflow permissions*, deixe **Read and write permissions**.
- A página respeita os contratos: selos, região de entrega, serviços e a quantidade de itens do catálogo (5 sem contrato) seguem as mesmas regras do site.
- O número do WhatsApp **não aparece em claro** no HTML: vai mascarado e é aberto por script, como no resto do site.
- **Domínio:** `lojasdocajueiro.com.br` está em `gerar_paginas.py` (`DOMINIO_PADRAO`) e em `parceiro.html` (`DOMINIO`). Se mudar, troque nos dois.

## Limites (GitHub Pages)

- Não dá para mandar cabeçalhos HTTP nem um `<head>` diferente por URL. Por isso o `canonical` e o `noindex` da página operacional são colocados por JavaScript. O Google executa JavaScript e costuma respeitar, mas é uma dica, não uma ordem. O que protege de verdade contra duplicação é a pública ter canonical próprio, estar no sitemap e ser o endereço compartilhado.
- `/parceiro/mm-artesanato` (sem a barra final) é completado pelo servidor para `/parceiro/mm-artesanato/`; o canonical, o sitemap e o botão Compartilhar já usam a versão com barra.
- `/parceiro/` (sem loja) e `/parceiro/loja-inexistente/` mostram o `404.html`.
- O formato antigo `parceiro/<loja>.html` é apagado pelo gerador na primeira execução.
