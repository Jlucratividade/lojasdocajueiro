# Painel de contratação (Google Apps Script)

O que isto faz: o lojista abre o **appAdm** (`/adm/`) pelo link que você enviou, escolhe os recursos e o período, paga o Pix, e o GAS libera tudo sozinho: estende a validade na planilha e reescreve `dados/contratos.json` no GitHub. O visitante continua lendo só o GitHub Pages.

Comece no **modo manual** (sem Mercado Pago) para testar o fluxo inteiro, e só depois ligue o Pix automático.

## 1. Planilha e script
1. Crie uma planilha no Google Drive (ex.: "Cajueiro • Painel").
2. **Extensões › Apps Script**. Apague o conteúdo e cole `gas/Code.gs`.
3. Em **Configurações do projeto**, marque *Mostrar arquivo de manifesto appsscript.json* e substitua o conteúdo por `gas/appsscript.json`.
4. Escolha a função `configurarPlanilha` e clique em **Executar** (autorize quando pedir). Ela cria as abas Lojas, Contratos, Pedidos e Log.

## 2. Propriedades do script
**Configurações do projeto › Propriedades do script › Adicionar**:

| Propriedade | Valor |
|---|---|
| `SITE_URL` | `https://lojasdocajueiro.com.br` |
| `GITHUB_REPO` | `seu-usuario/nome-do-repositorio` |
| `GITHUB_TOKEN` | token do GitHub (passo 3) |
| `GITHUB_BRANCH` | `main` (se for outro, informe) |
| `PIX_MODO` | `manual` (depois `mercadopago`) |
| `PIX_CHAVE_MANUAL` | sua chave Pix (modo manual) |
| `MP_ACCESS_TOKEN` | access token de produção (modo mercadopago) |
| `PIX_EMAIL_PAGADOR` | seu e-mail (modo mercadopago) |

## 3. Token do GitHub
GitHub › Settings › Developer settings › **Fine-grained personal access tokens** › Generate:
- *Repository access*: **Only select repositories** → só este repositório.
- *Permissions › Repository › Contents*: **Read and write** (nenhuma outra).
- Defina uma validade (até 1 ano) e anote a data para renovar. Se o token vencer, os pagamentos continuam sendo registrados, mas a publicação falha até você trocar o token.

## 4. Lojas e links de acesso
1. Recarregue a planilha: aparece o menu **Cajueiro**.
2. **Cajueiro › Sincronizar lojas do site** (lê `dados/estabelecimentos.json` e preenche a aba Lojas).
3. **Cajueiro › Gerar links de acesso**: cria a aba "Links (apague depois)" com um link por loja. Envie cada um por WhatsApp e **apague a aba**. Na planilha fica só o hash da chave; se um link for perdido ou vazar, use *Novo link de acesso* (o antigo para de funcionar).
4. Para suspender uma loja, mude `ativo` para `NAO` na aba Lojas.

## 5. Publicar o painel
1. **Implantar › Nova implantação › Aplicativo da Web**: *Executar como*: **Eu**; *Quem pode acessar*: **Qualquer pessoa**.
2. Copie a URL terminada em `/exec` e cole em `dados/config.json` (`gasUrl`). Publique no GitHub.
3. Execute `instalarGatilho` uma vez: cria a rotina de 5 minutos (confirma pagamentos pendentes e reenvia publicações que falharam).
4. Sempre que alterar o `Code.gs`: **Implantar › Gerenciar implantações › editar › Nova versão**. A URL continua a mesma.

## 6. Testar (modo manual)
1. Abra o link de uma loja → escolha um recurso → **Gerar Pix**. Aparece a sua chave e o código do pedido.
2. Na aba **Pedidos**, selecione a linha do pedido e use **Cajueiro › Confirmar pedido da linha selecionada**.
3. Confira: aba Contratos com a validade, um commit novo em `dados/contratos.json`, e o app mostrando "Pagamento confirmado!". Aguarde 1 a 3 minutos (publicação do GitHub Pages) e abra a loja pelo botão "ver minha loja agora".

## 7. Ligar o Pix automático (Mercado Pago)
1. Crie uma aplicação em mercadopago.com.br/developers e copie o **access token de produção**.
2. Altere `PIX_MODO` para `mercadopago` e preencha `MP_ACCESS_TOKEN` e `PIX_EMAIL_PAGADOR`.
3. Faça um teste real com valor baixo (reduza temporariamente o `preco` de um recurso em `dados/planos.json`) e pague com o seu banco.
4. O app consulta o pagamento a cada 5 segundos; a rotina de 5 minutos cobre quem fechou o app antes de pagar.

> **Por que não há webhook:** o GAS responde a requisições externas com um redirecionamento e não lê os cabeçalhos de assinatura, o que torna webhooks pouco confiáveis. Por isso o GAS é quem pergunta ao Mercado Pago, e só libera se o pagamento estiver **aprovado**, com o **mesmo valor** e a **referência do pedido**.
> A API de pagamentos usada (`/v1/payments`) está em transição para uma nova API "Orders" do Mercado Pago. Se ela for descontinuada, só a função `criarCobrancaPix_` e `verificarPagamento_` precisam mudar.

## Cuidados
- **O GAS roda com a sua conta.** Não compartilhe a planilha: ela guarda pedidos e os tokens ficam nas propriedades do script.
- `dados/contratos.json` é **público** (só id da loja, recurso e validade). Contratos vencidos são retirados dele uma vez por dia.
- O valor é sempre calculado no servidor a partir de `dados/planos.json` e `dados/config.json` publicados no site. Mudou preço ou desconto? Basta publicar o arquivo (o GAS lê com cache de 5 minutos).
- Cada Pix tem validade de 35 minutos (`PIX_VALIDADE_MIN`). Pedidos não pagos ficam como "expirado".
- Cada loja pode gerar no máximo 10 pedidos por hora.
- Aspectos fiscais (emissão de recibo/nota) ficam fora deste sistema: converse com um contador antes de cobrar.

## Testes sem tocar em nada real
```
node ferramentas/testes-gas.js        # simula Google, Mercado Pago e GitHub
python3 ferramentas/testes-adm.py     # simula o GAS e abre o appAdm no Chromium
```
