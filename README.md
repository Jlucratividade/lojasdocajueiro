# Galeria do Cajueiro

Site estático (HTML + CSS + JavaScript puro, Tailwind via CDN) com uma "referência virtual" para cada loja ao redor do Maior Cajueiro do Mundo, em Pirangi do Norte (RN). Não precisa de servidor nem de build: funciona direto no **GitHub Pages**.

## Estrutura

```
index.html              Galeria: lista, busca, filtro por categoria e "aberto agora"
loja.html               Modelo da página de loja (também aceita loja.html?id=mm-artesanato)
<id>/index.html         Geradas por gerar-paginas.js: URL limpa, ex. /mm-artesanato
adm/index.html          appAdm: painel do lojista (contratar recursos por Pix)
gas/                    Back-end em Google Apps Script (Code.gs) e LEIA-ME.md com a instalação
ferramentas/            Testes (testes-gas.js, testes-adm.py) e gerador de imagens de preview
gerar-paginas.js        Gera as pastas acima e o sw-lista.js (PWA) a partir de dados/estabelecimentos.json
manifest.webmanifest    Dados do app instalável
sw.js, sw-lista.js      Service worker (offline) e sua lista de arquivos
img/                    Ícones do app
css/estilo.css          Estilos complementares
js/comum.js             Utilitários (WhatsApp, horário, ilustrações)
js/modulos.js           Recursos: rádio, vitrine, fotos, informações, bot
js/app-galeria.js       Lógica da página inicial
js/app-loja.js          Monta a página da loja conforme os recursos cadastrados
js/radio.js, js/anuncios.js   Player de rádio e publicidade (home e lojas gratuitas)
scripts/                Validador dos dados (validar-loja.js, validar-dados.js, testar-validacao.js)
dados/estabelecimentos.json   Lista dos ids das lojas exibidas
dados/lojas/<id>.json        Um arquivo por loja (dados + recursos)
dados/config.json, planos.json, contratos.json, site.json   Configurações do site
dados/anuncios-home.json, anuncios-lojas.json   Listas de publicidade
dados/modelo-loja.json       Loja em branco com todos os campos (para copiar)
```

## Publicar no GitHub Pages

1. Crie um repositório e envie estes arquivos para a raiz (branch `main`).
2. Em **Settings → Pages**, escolha *Deploy from a branch*, branch `main`, pasta `/ (root)`.
3. O site fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

Para testar localmente **é preciso um servidor simples**, porque os dados são arquivos JSON lidos com `fetch()` (não funcionam abrindo o HTML por duplo clique). Na pasta do projeto: `python3 -m http.server` e abra `http://localhost:8000`.

## Cadastrar uma nova loja

1. Copie `dados/modelo-loja.json` para `dados/lojas/<slug>.json` (slug em minúsculas, sem espaços: `a-z`, `0-9`, `-`; o campo `slug` precisa ser igual ao nome do arquivo e o `id` deve ser um número novo).
2. Edite os dados e **remova os recursos que a loja não tem**.
3. Acrescente o slug em `dados/estabelecimentos.json`.
4. Rode `node gerar-paginas.js` (cria a pasta `<slug>/index.html`, que dá a URL limpa `seudominio.com.br/<id>`) e envie a nova pasta ao GitHub.

O arquivo da loja é JSON puro (aspas duplas, sem vírgula sobrando, sem comentários).

Cada loja pode ter um arquivo próprio, então cada lojista pode editar só o seu (via Pull Request, por exemplo).

## Recursos grátis e pagos (contratos)

Quem decide o que aparece para o visitante são três arquivos em `dados/`:

| Arquivo | Para quê |
|---|---|
| `config.json` | Prazo de atualização (`atualizacaoSegundos`, hoje 1), tamanho da lista grátis, fuso |
| `planos.json` | Catálogo de recursos: seção, nome, se é **grátis** ou **pago**, dependências, selo e preço provisório |
| `contratos.json` | Por loja, até quando cada recurso pago está liberado, dentro de `contratos`: `"mm-artesanato": { "radio": "2026-12-31" }` |

- **Grátis:** foto da fachada (campo `capa`), horário/mapa/contatos e lista de produtos (nome + preço, sem imagem, até `listaGratisMaxProdutos`).
- **Pagos:** catálogo, vitrine, carrinho (exige catálogo), galeria de fotos, bot, rádio e canal do Telegram. Aparecem só com contrato válido (a data vale até o fim do dia, horário do RN). Vencido o contrato, o recurso some sozinho, sem precisar publicar nada; os dados da loja ficam guardados.
- A loja cadastra o conteúdo normalmente (produtos em `produtos`, rádio em `recursos.radio`, etc.). O contrato só decide se aparece.
- Para mudar o que é grátis ou pago, edite `gratuito` em `planos.json`.

### Atualização dos dados
Cada visitante (navegador ou app) baixa os dados novos (lojas, planos, contratos) no máximo a cada `atualizacaoSegundos` (em `dados/config.json`; hoje 1 segundo, ou seja, quase sempre busca de novo; para voltar a 24 h use `86400`). O próprio `config.json` pode levar alguns minutos para chegar, por causa do cache do GitHub Pages. O botão **"Sou lojista: ver minha loja agora"** (rodapé da loja) força a atualização na hora; `?agora=1` no endereço faz o mesmo. Alterações em `dados/` não exigem rodar o gerador (exceto título, descrição e imagem de compartilhamento de cada loja).

## Campos de uma loja (modelo v1)

Arquivo: `dados/lojas/<slug>.json`. Modelo completo para copiar: `dados/modelo-loja.json`.
Regra de compatibilidade: novos campos serão sempre **opcionais** e nenhum campo existente será renomeado; campos desconhecidos são ignorados.

| Campo | Observação |
|---|---|
| `versaoEsquema` | Sempre `1` por enquanto |
| `id` | Identificador interno (ex. `"001"`). Fixo, não aparece para o visitante |
| `slug` | Endereço da loja (`/mm-artesanato/`) e nome do arquivo. `a-z`, `0-9`, `-`. Não muda depois de publicado |
| `nome` | Obrigatório |
| `categoria`, `slogan`, `descricao`, `tags`, `icone` | Textos da galeria e da busca. `icone`: `caju`, `rede`, `cesto`, `croche`, `bolsa`, `luminaria`, `doce`, `loja` |
| `endereco` | Objeto: `texto` (endereço em uma linha), `rua`, `numero`, `bairro`, `cidade`, `estado`, `cep`, `referencia` ("como chegar"), `mapaUrl`. Se `texto` faltar, o site monta com rua, número, bairro, cidade e estado |
| `contato` | `whatsapp` (só dígitos com DDI+DDD, ex. `5584999549734`), `telefone`, `emailPublico`. O telefone da loja **não é exibido** em texto, só o botão de contato |
| `redes` | `instagram` (arroba sem `@`), `site` |
| `horario` | `seg`…`dom` no formato `"08:00-12:00,14:00-18:00"` ou `"fechado"` (fuso do RN) |
| `servicos` | Lista de serviços (reservado, ainda sem uso na página) |
| `produtos` | Lista `[ {nome, preco, descricao, categoria, imagem} ]` (`imagem` é só a foto do produto), usada pela lista grátis, catálogo, vitrine e carrinho |
| `capa` | URL da **foto da fachada** (recurso grátis; é a imagem do cartão na galeria). Campo próprio: não se mistura com fotos nem com imagens de produtos |
| `fotos` | Galeria de fotos do espaço (recurso pago `fotos`): `[ {publicId, url, legenda, ordem} ]`, na ordem de `ordem` |
| `logo` | URL de imagem (opcional) |
| `recursos` | Blocos opcionais abaixo |
| `imagemCompartilhar` | Opcional: imagem de preview ao compartilhar |
| `atualizadoEm` | Data e hora da última alteração (será preenchido pelo painel) |

Nomes de pasta que **não podem** ser usados como `slug`: `css`, `js`, `dados`, `data`, `img`, `index`, `loja`, `admin`, `estabelecimentos`, `ferramentas`, `assets`, `modelo`, `scripts`, `esquema`, `sw`, `manifest`.

### Recursos (todos opcionais)

- **`radio`**: `{ "streamUrl": "https://stream.zeno.fm/...", "nome": "...", "descricao": "..." }`
- **`vitrine`** / **`catalogo`**: só títulos (`titulo`, `sobretitulo`); os produtos vêm de `produtos`. Só entram na vitrine os produtos com `imagem`.
- **`telegram`**: `{ "url": "https://t.me/seu_canal" }`
- 
- **`bot`**: atendimento por palavras-chave, sem servidor. Cada `opcoes[]` tem `rotulo`, `palavras` e `tipo`: `texto` (usa `resposta`), `horario`, `local`, `vitrine`, `whatsapp`, `instagram`. Se não entender, oferece levar a pergunta ao WhatsApp da loja.
- O bloco **Informações** (horário + como chegar) aparece em toda loja.

## Criar um recurso novo

Escreva uma função `moduloXxx(loja, elemento)` em `js/modulos.js`, registre em `MODULOS` e passe a usar `recursos.xxx` no JSON da loja. A galeria exibe selos dos recursos em `RECURSOS` de `js/app-galeria.js`.

## Home: publicidade, rádio da Galeria e contato do criador

- **Listas de publicidade em JSON (um arquivo para cada lugar):**
  - `dados/anuncios-home.json`: slide da home, logo abaixo da rádio. Imagem **1200×300 px**.
  - `dados/anuncios-lojas.json`: banner pequeno das lojas gratuitas (máx. 468 px de largura, centralizado, rótulo discreto "Publicidade", para parecer um intruso). Imagem **936×120 px**.
  - Cada arquivo é uma lista `[ {...}, {...} ]`. Campos: `id`, `anunciante`, `imagem` (URL ou caminho), `link` (https://..., vazio = sem clique), `alt`, `inicio` e `fim` (`"AAAA-MM-DD"`, inclusive, horário do RN; opcionais) e `lojaId` (opcional: o anúncio não aparece na página dessa própria loja). JSON não aceita comentários nem vírgula sobrando.
  - Sem anúncio vigente aparece "Seu anúncio aqui", que leva ao WhatsApp do criador. **Os 2 anúncios de cada arquivo são de exemplo:** troque ou apague.
  - São lidos por `fetch`, junto com a atualização dos dados (`atualizacaoSegundos`). Isso exige **http(s)**: em `file://` (duplo clique) o navegador bloqueia JSON e aparece só o anúncio da casa. Para testar anúncios localmente use `python3 -m http.server`.
- **Banner nas lojas gratuitas:** toda loja **sem nenhum recurso pago vigente** mostra o banner de `anuncios-lojas.json`; basta contratar qualquer recurso para ele sumir.
- **Rádio da Galeria:** `radioSite` em `dados/config.json`. Sem `streamUrl`, o player aparece como "Em breve".
- **Contato do criador:** `criador.whatsapp` em `dados/config.json` (DDI+DDD+número). O número é formatado sozinho, como (84) 98123-4567, e há botão "Copiar número". `criador.nome` é opcional.
- **Telefones das lojas:** não aparecem em texto nas páginas das lojas; só o botão "Falar com a loja" (e os botões de WhatsApp de produtos e bot). O número continua existindo no endereço do botão (`wa.me/...`), como em qualquer link de WhatsApp. O campo antigo `whatsappExibicao` não é mais usado.

## Painel do lojista e Pix (appAdm + GAS)

Cada lojista recebe um link `https://seudominio.com.br/adm/#k=<chave>` (a chave identifica a loja). No painel ele marca os recursos, escolhe o período e paga o Pix; o GAS confirma o pagamento, atualiza a validade na planilha e reescreve `dados/contratos.json` no GitHub. O visitante vê a mudança assim que a publicação termina (1 a 3 minutos) e a atualização dos dados passa (`atualizacaoSegundos`), ou na hora, pelo botão "ver minha loja agora".
Instalação completa e cuidados: **`gas/LEIA-ME.md`**. Preços e períodos: `dados/planos.json` e `dados/config.json`.

## App instalável (PWA)

O site é um PWA: no Android/Chrome/Edge aparece o botão **Instalar app**; no iPhone, Safari › Compartilhar › *Adicionar à Tela de Início*. Funciona offline com o que o visitante já abriu (a rádio precisa de internet).

- `manifest.webmanifest`: nome, cores e ícones (`img/`).
- `sw.js`: service worker (cache offline). Só funciona em **HTTPS** ou `localhost` (GitHub Pages com domínio próprio serve HTTPS; ative *Enforce HTTPS* em Settings › Pages).
- `sw-lista.js`: gerado por `node gerar-paginas.js`, com a lista de arquivos e a versão do cache. **Sempre rode o gerador antes de publicar alterações**, senão os visitantes continuam vendo a versão antiga guardada.
- Para testar o PWA localmente: `python3 -m http.server` e abra `http://localhost:8000` (em `file://` o service worker não roda, mas o site funciona normalmente).

## Preview ao compartilhar (WhatsApp, Instagram, etc.)

- Domínio e dados gerais do site: `dados/site.json` (`url` precisa ser o endereço final, com https).
- Imagem de cada loja: salve `img/compartilhar/<id>.jpg` (**1200×630 px, JPG, até ~300 KB**). Ou aponte outra com o campo `imagemCompartilhar` no arquivo da loja.
- Imagem da página inicial: `img/compartilhar/galeria.jpg` (também escrita à mão no `<head>` do `index.html`).
- Depois de trocar imagens ou textos: `node gerar-paginas.js`, publicar, e forçar a releitura em developers.facebook.com/tools/debug (o WhatsApp guarda o preview antigo em cache).
- `ferramentas/gerar-imagens-compartilhar.py` (opcional) cria imagens padrão com o nome da loja.

## Segurança e validação dos dados

Os dados das lojas são **texto puro**: o site nunca interpreta HTML vindo de um JSON (tudo passa por `Util.esc` ou `textContent`).
Links só funcionam com `https://`; imagens só do Cloudinary da galeria (`cloudinaryNome` em `dados/config.json`) e, no servidor, só da pasta da própria loja.

| Comando | Para quê |
|---|---|
| `node scripts/validar-dados.js` | Confere todos os arquivos de `dados/` (rode antes de publicar) |
| `node scripts/testar-validacao.js` | Testes automáticos do validador, com entradas maliciosas |

`scripts/validar-loja.js` é o validador único: roda no Node, no GitHub Action (próxima etapa) e será copiado para o Apps Script (Etapa 6). Ele **não corrige em silêncio**: devolve mensagens de erro em português e uma cópia "limpa" só com os campos permitidos. Campos desconhecidos são descartados; `id` e `slug` vêm sempre do cadastro, nunca do lojista.

## Observações

- As lojas "EXEMPLO" são fictícias: apague os arquivos e tire os ids de `dados/estabelecimentos.json` antes de publicar.
- Os dados são públicos. Não coloque nada sensível neles.
- Rádios Zeno: o navegador só toca streams em HTTPS e após um clique do visitante.
