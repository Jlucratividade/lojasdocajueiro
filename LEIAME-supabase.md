# Lojas no Supabase + cadastro pelo MacroDroid

Como funciona, em uma frase: a pessoa preenche o `cadastro.html` → chega uma mensagem no WhatsApp da equipe →
o **MacroDroid** lê a notificação e manda o texto para o Supabase → o banco monta o cadastro sozinho →
a **home** lê a tabela `lojas` e mostra cada loja com o selo **Aberto/Fechado**.

```
cadastro.html ──WhatsApp──▶ celular da equipe ──MacroDroid──▶ Supabase (função loja_mensagem)
                                                                      │
                          index.html (home) ◀──── lê a tabela lojas ──┘
```

Arquivos: `ferramentas/supabase-lojas.sql` (banco), `cadastro.html` (formulário), `index.html` (home).

---

## Parte 1 · Criar o banco (uns 10 minutos)

1. Entre em <https://supabase.com>, crie a conta e clique em **New project**.
   Nome: `lojas-do-cajueiro`. Região: **South America (São Paulo)**. Anote a senha do banco (você quase não vai usá-la).
2. No menu da esquerda abra **SQL Editor** → **New query**. Abra o arquivo `ferramentas/supabase-lojas.sql`, copie **tudo**, cole e clique em **Run**.
   Deve terminar com "Success". (Já existia uma tabela `lojas`? O script a renomeia para `lojas_antiga`, sem apagar nada, e cria a nova. Pode rodar o script mais de uma vez.)
3. Crie as duas senhas do sistema. Ainda no SQL Editor, rode (troque pelos seus valores):

   ```sql
   select interno.definir_segredos('uma-chave-longa-so-para-o-macrodroid', 'senha-da-equipe');
   ```
   - **Chave** (mín. 16 letras): fica só no MacroDroid. Sem ela, ninguém consegue gravar no banco.
   - **Senha da equipe** (mín. 6): vai nas mensagens de *atualizar / aprovar / ocultar / excluir*.
   - O banco guarda só o "hash" das duas. Se perder, é só rodar o comando de novo com valores novos.
4. Confira no **Table Editor → lojas**: deve existir a linha `mm-artesanato`.

### Teste sem MacroDroid (no próprio SQL Editor)

```sql
select public.loja_mensagem(E'*Novo cadastro grátis · Lojas do Cajueiro*\n\nEstabelecimento: Lanchonete do Zé\nCategoria: Alimentação\nSubcategoria: Lanchonete\nRua: Avenida Praia Grande\nNúmero: s/n\nBairro: Pirangi do Sul\nCidade: Parnamirim/RN\nTelefone: (84) 99999-1234\nWhatsApp: Sim\nHorário: Seg a Sex, 8h às 18h');
```
Resposta esperada: `✅ Cadastro recebido: Lanchonete do Zé (lanchonete-do-ze) · PENDENTE de aprovação`.
Veja a linha nova em **Table Editor → lojas** (o telefone aparece mascarado; isso é proposital, é como o site o guarda).

---

### Atualizando um banco que já existe (versão 8: produtos e serviços)

Rode o `ferramentas/supabase-lojas.sql` inteiro no SQL Editor **antes** de publicar o site novo.
O site e o formulário novos usam colunas e campos que só existem depois disso.

---

## Parte 2 · Ligar o site ao banco

1. No Supabase: **Project Settings → API Keys** (ou *API*). Copie:
   - **Project URL**, algo como `https://abcdefgh.supabase.co`
   - **Publishable key** (`sb_publishable_...`). Se só aparecer a antiga, a **anon public** também serve.
   - **Nunca** use a `secret` / `service_role` no site.
2. No `index.html`, procure `SUPABASE_URL` e `SUPABASE_KEY` e cole os dois valores entre as aspas.
3. Publique o site e abra a home. Lojas **ativas** aparecem; as pendentes não.
   Para a loja do teste aparecer: mande o comando **Aprovar** (Parte 4) ou, no Table Editor, marque `ativa` como true.
4. Se o banco não responder, a home mostra a última lista guardada no aparelho (ou o `lojas.json`, na primeira visita).
   Deixando `SUPABASE_URL` vazio, o site volta a usar só o `lojas.json`.

### Horário de funcionamento (como a home descobre Aberto/Fechado)

No cadastro a pessoa escolhe **Seg a Sex / Seg a Sáb / Todos os dias** (ou **Escolher dias**, com até 3 horários, para o sábado diferente, por exemplo).
O formulário sempre escreve num formato fixo, e o banco transforma em dados por dia na coluna `horarios`:

| Texto (`horario`) | Dados (`horarios`) |
|---|---|
| `Seg a Sex, 8h às 18h` | `{"seg":["08:00","18:00"], ..., "sab":null, "dom":null}` |
| `Seg a Sex, 8h às 17h; Sáb, 8h às 12h` | sábado com faixa própria |
| `Seg a Qua, Sex, Dom, 8h às 18h` | só esses dias |
| `Todos os dias, 18h às 2h` | passa da meia-noite (`["18:00","02:00"]`) |

A home compara com a hora de Recife (`fusoHorario` do `lojas.json`) e atualiza o selo a cada minuto; o chip **Aberto agora** filtra por isso.
Horário que o banco não entende (texto digitado à mão) fica salvo, mas a loja aparece **sem selo**; a resposta do banco avisa com ⚠️.

---

## Parte 3 · MacroDroid no celular da equipe

Use o celular que recebe os WhatsApps do número da equipe.

**Macro 1 · "Cajueiro → Supabase"**

1. **Gatilho:** *Notificação → Notificação recebida*. Aplicativo: WhatsApp (ou WhatsApp Business, o que receber o número da equipe).
   Conteúdo do texto: *contém* `Novo cadastro` — e, para os comandos da Parte 4, adicione mais gatilhos iguais (ou uma condição "OU")
   com `Atualizar cadastro`, `Aprovar`, `Ocultar`, `Excluir`, `Consultar`.
2. **Ação:** *Conectividade → Requisição HTTP*:
   - Método: **POST**
   - URL: `https://SEU-PROJETO.supabase.co/rest/v1/rpc/loja_mensagem`
   - Cabeçalhos (um por linha):
     - `apikey`: a publishable key
     - `x-chave`: a chave que você criou no passo 3 da Parte 1
     - `Content-Type`: `text/plain`
   - Corpo da requisição: o **texto da notificação**. Toque no botão **"…"** ao lado do campo e escolha o texto da notificação
     (o nome da variável muda conforme a versão do app; escolha a do *texto*, não a do título). Envie como texto puro.
   - Marque para guardar a resposta numa variável de texto.
   - Usar `text/plain` evita erro com aspas e quebras de linha que existem nas mensagens.
3. **Ação:** *Mostrar notificação* (ou *Toast*) com a variável da resposta. Assim a equipe vê na hora
   `✅ Cadastro recebido: ... PENDENTE de aprovação` ou `❌ Corrija: telefone com DDD`.

**Teste com `curl`** (no computador, antes de mexer no MacroDroid):

```bash
curl -X POST "https://SEU-PROJETO.supabase.co/rest/v1/rpc/loja_mensagem" \
  -H "apikey: SUA_PUBLISHABLE_KEY" -H "x-chave: SUA_CHAVE" -H "Content-Type: text/plain" \
  --data-binary $'Consultar\nSenha: SUA_SENHA'
```
Resposta: `"📋 2 no ar · 1 pendentes (...)"`. Se vier `Chave inválida`, o cabeçalho `x-chave` não bate. Se vier 401, confira o `apikey`.
Se o seu projeto só tiver a chave antiga (anon, que é um JWT), acrescente também `Authorization: Bearer SUA_CHAVE_ANON`.

**Cuidados no celular**
- Deixe as notificações do WhatsApp ligadas e tire o MacroDroid da economia de bateria; dê a ele o acesso a notificações.
- Se o WhatsApp entregar o texto **cortado** na notificação (mensagens longas), o cadastro chega incompleto e o banco responde com ❌.
  Faça o teste real com uma mensagem completa do formulário antes de divulgar. Se cortar, a saída é a equipe abrir a mensagem e reenviá-la.
- O MacroDroid pode disparar duas vezes para a mesma mensagem: tudo bem, o banco não duplica
  (telefone já existente = `❌ Cadastro recusado`).

---

## Parte 4 · O CRUD por mensagem

A primeira linha da mensagem diz o que fazer. Os campos seguem o formato `Rótulo: valor`, um por linha (se o celular juntar tudo numa linha só, também funciona).

| Ação | Quem manda | Mensagem |
|---|---|---|
| **Criar** | qualquer pessoa (é a mensagem do formulário) | `*Novo cadastro grátis · Lojas do Cajueiro*` + campos |
| **Consultar** | equipe | `Consultar` · `Senha: ...` · (opcional) `Loja: slug, telefone ou nome` |
| **Aprovar** (colocar no ar) | equipe | `Aprovar` · `Senha: ...` · `Loja: ...` |
| **Atualizar** | equipe | `Atualizar cadastro` · `Senha: ...` · `Loja: ...` · só os campos que mudam |
| **Ocultar** (tirar do ar, dá para voltar) | equipe | `Ocultar` · `Senha: ...` · `Loja: ...` |
| **Excluir** (apaga para sempre) | equipe | `Excluir` · `Senha: ...` · `Loja: ...` |

A equipe manda esses comandos, do próprio WhatsApp, para o número da equipe (o celular com o MacroDroid lê a notificação).

Exemplos:

```
Atualizar cadastro
Senha: senha-da-equipe
Loja: lanchonete-do-ze
Horário: Todos os dias, 7h às 23h
Slogan: O melhor da praia
Imagem: https://res.cloudinary.com/...
Instagram:
```
- Campo **ausente** = não muda. Campo **presente e vazio** (como `Instagram:`) = limpa (só os opcionais).
- Rótulos que só a equipe pode usar: `Slogan`, `Imagem` (https), `Página` (`parceiro?p=slug` ou https), `Ordem` (número menor aparece primeiro).
- `Loja:` aceita o **slug**, o **telefone** ou o **nome**. Se mais de uma loja combinar, use o slug.

```
Consultar
Senha: senha-da-equipe
```
→ `📋 12 no ar · 3 pendentes (slug-1, slug-2, slug-3)`

### Novos cadastros entram PENDENTES

Para não publicar na home uma mensagem de qualquer pessoa sem ninguém olhar, todo cadastro novo nasce com `ativa = false`.
A equipe vê a notificação, confere e manda `Aprovar`. Se preferir publicar na hora, rode no SQL Editor:

```sql
update interno.config set publicar_automatico = true;   -- false volta ao modo com aprovação
```

---

## Loja gratuita × paga (campo `gratis`)

Todo cadastro novo nasce **gratuito** (`gratis = true`).

| | Gratuita | Paga (`gratis = false`) |
|---|---|---|
| Na home | avatar com iniciais em cor quase apagada | foto de perfil ou cor viva |
| Ao clicar | os dados são gravados no aparelho (IndexedDB) e abre `parceiro?p=loja` | abre o endereço do campo `pagina` |
| Link recebido de fora | sem os dados no aparelho, mostra o aviso com `https://lojasdocajueiro.com.br?p=loja` | usa o `loja.json` ou a página própria |

O botão Compartilhar de uma loja gratuita já envia o endereço `…?p=loja`.

**Transformar em paga** (depois de criar a página à mão):

```
Atualizar cadastro
Senha: senha-da-equipe
Loja: loja-de-flores
Grátis: Não
Página: /loja-de-flores
```

Sem `Página`, a loja paga continua em `parceiro?p=loja` e precisa de `parceiros/loja/loja.json`.
No modo sem Supabase, o campo fica em `lojas.json` (`"gratis": false`).

### Banco que já existe: atualize ANTES de publicar o site

Rode de novo o arquivo `ferramentas/supabase-lojas.sql` inteiro no SQL Editor (não apaga lojas nem senhas).
A home nova pede a coluna `gratis`; sem ela, a consulta falha e aparece a lista antiga.

## Produtos no cadastro gratuito

O formulário aceita até 3 produtos (nome, descrição e preço). Na mensagem eles vão assim:

```
Itens: 2
(...dados da loja...)
Item 1: Pastel | R$ 8,00 | Queijo ou carne
Item 2: Suco de caju | | Copo de 300 ml
Fim dos itens
```

Se `Fim dos itens` não chegar, o banco recusa a mensagem como cortada. Para a equipe trocar os produtos, use
`Atualizar cadastro` com as linhas `Itens`, `Item 1`... e `Fim dos itens` (a lista é substituída inteira; `Itens: 0` apaga).

**Antes de publicar, rode de novo `ferramentas/supabase-lojas.sql`:** a home passa a pedir a coluna `produtos`.

## Segurança, em resumo

- Visitantes (a home) **só leem** lojas ativas e só as colunas públicas. Não conseguem gravar, nem ver `mensagem_original`.
- Gravar só é possível pela função `loja_mensagem`, e ela exige a **chave** no cabeçalho `x-chave`.
  Atualizar/aprovar/ocultar/excluir exigem, além disso, a **senha da equipe** na mensagem.
- Se o celular for perdido: rode `select interno.definir_segredos('nova-chave-longa', 'nova-senha');` e atualize o MacroDroid.
- Links de imagem, página e localização são validados (nada de `javascript:`).

## Para saber

- Mudou categorias ou bairros no `cadastro.html`? Mude também na tabela (`check` da coluna) e nas listas dentro de `interno.validar` no SQL.
- Cada resposta do banco é uma frase única; ela aparece entre aspas e com `\n` se tiver quebra de linha. É normal.
- Projetos gratuitos do Supabase pausam após cerca de 1 semana sem nenhuma requisição. Com a home no ar, as visitas já contam como uso.
- Faça um backup de vez em quando: **Table Editor → lojas → Export → CSV**.
- Horário que passa da meia-noite (ex.: 18h às 2h) é entendido pela **home**. As páginas internas de cada loja (`parceiro?p=...`),
  que usam o `loja.json`, ainda não tratam isso; para lojas com página própria, use horários dentro do mesmo dia.
- O botão **Conhecer os planos** (páginas bloqueadas das lojas) agora abre o WhatsApp da equipe com a mensagem pronta.

## Indicações, parceiro e destaque

| Coluna | O que guarda |
|---|---|
| `indicadopor` | slug da loja que indicou este cadastro |
| `indicacoes` | quantos cadastros esta loja indicou |
| `parceiro` | data até quando é parceira: aparece primeiro na lista |
| `destaque` | data até quando fica em "Lojas Destaques" |

- Ao chegar a **10** indicações: `parceiro` ganha 30 dias (uma única vez).
- A cada **20** indicações (20, 40, 60...): `destaque` ganha 5 dias.
- Data futura soma em cima dela; vazia ou vencida conta a partir de hoje.
- A indicação é contada no momento do cadastro. Não conta: cadastro recusado ou loja não encontrada.
- Excluir uma loja indicada **não** desconta a indicação.
- Para ajustar à mão: Table Editor do Supabase (datas no formato AAAA-MM-DD).
- Link de indicação: `https://lojasdocajueiro.com.br/cadastro?indicadopor=slug-da-loja`
- Na HOME, parceiras aparecem primeiro e as demais são sorteadas; a coluna `ordem` não define mais a posição.

**Antes de publicar, rode de novo `ferramentas/supabase-lojas.sql`:** a home passa a pedir `destaque` e `parceiro`.

**Um telefone, um cadastro:** "Novo cadastro" com número já existente é recusado, e a resposta ao MacroDroid diz em
qual loja o número está. Para uma segunda loja do mesmo dono, cadastre pelo Table Editor do Supabase.
