# Galeria do Cajueiro

Site estático (HTML + CSS + JavaScript puro, Tailwind via CDN) com uma "referência virtual" para cada loja ao redor do Maior Cajueiro do Mundo, em Pirangi do Norte (RN). Não precisa de servidor nem de build: funciona direto no **GitHub Pages**.

## Estrutura

```
index.html              Galeria: lista, busca, filtro por categoria e "aberto agora"
loja.html               Página de uma loja (loja.html?id=mm-artesanato)
css/estilo.css          Estilos complementares
js/comum.js             Utilitários (WhatsApp, horário, ilustrações)
js/modulos.js           Recursos: rádio, vitrine, fotos, informações, bot
js/app-galeria.js       Lógica da página inicial
js/app-loja.js          Monta a página da loja conforme os recursos cadastrados
data/lojas/index.json   Lista dos ids das lojas exibidas
data/lojas/<id>.json    Um arquivo por loja (dados + recursos)
```

## Publicar no GitHub Pages

1. Crie um repositório e envie estes arquivos para a raiz (branch `main`).
2. Em **Settings → Pages**, escolha *Deploy from a branch*, branch `main`, pasta `/ (root)`.
3. O site fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

Para testar localmente use um servidor simples (o `fetch` não funciona abrindo o arquivo direto): `python3 -m http.server` e abra `http://localhost:8000`.

## Cadastrar uma nova loja

1. Copie `data/lojas/mm-artesanato.json` para `data/lojas/<id-da-loja>.json` (id em minúsculas, sem espaços: `a-z`, `0-9`, `-`).
2. Edite os dados e **remova os recursos que a loja não tem**.
3. Acrescente o id em `data/lojas/index.json`.

Cada loja pode ter um arquivo próprio, então cada lojista pode editar só o seu (via Pull Request, por exemplo).

## Campos de uma loja

| Campo | Observação |
|---|---|
| `id`, `nome` | obrigatórios |
| `slogan`, `descricao`, `categoria`, `tags` | textos da galeria e da busca |
| `icone` | ilustração padrão: `caju`, `rede`, `cesto`, `croche`, `bolsa`, `luminaria`, `doce`, `loja` |
| `capa`, `logo` | URLs de imagem (opcionais; use fotos em `img/` do repositório) |
| `referencia`, `endereco`, `mapaUrl` | "Como chegar" |
| `whatsapp` | só dígitos com DDI+DDD, ex. `5584999549734` |
| `whatsappExibicao`, `instagram` | texto do botão e arroba sem `@` |
| `horario` | `seg`…`dom` no formato `"08:00-12:00,14:00-18:00"` ou `"fechado"` (fuso do RN) |
| `recursos` | blocos opcionais abaixo |

### Recursos (todos opcionais)

- **`radio`**: `{ "streamUrl": "https://stream.zeno.fm/...", "nome": "...", "descricao": "..." }`
- **`vitrine`**: `{ "titulo": "...", "produtos": [ {nome, descricao, preco, categoria, icone|imagem} ] }`. Opcionalmente `produtosUrl` para ler os produtos de um JSON externo (se falhar, usa a lista embutida).
- **`fotos`**: `[ "url", { "url": "...", "legenda": "..." } ]`, com visualização ampliada.
- **`bot`**: atendimento por palavras-chave, sem servidor. Cada `opcoes[]` tem `rotulo`, `palavras` e `tipo`: `texto` (usa `resposta`), `horario`, `local`, `vitrine`, `whatsapp`, `instagram`. Se não entender, oferece levar a pergunta ao WhatsApp da loja.
- O bloco **Informações** (horário + como chegar) aparece em toda loja.

## Criar um recurso novo

Escreva uma função `moduloXxx(loja, elemento)` em `js/modulos.js`, registre em `MODULOS` e passe a usar `recursos.xxx` no JSON da loja. A galeria exibe selos dos recursos em `RECURSOS` de `js/app-galeria.js`.

## Observações

- As lojas "EXEMPLO" são fictícias: apague os arquivos e tire os ids do `index.json` antes de publicar.
- Dados em JSON são públicos. Não coloque nada sensível neles.
- Rádios Zeno: o navegador só toca streams em HTTPS e após um clique do visitante.
