# Galeria do Cajueiro

Site estático (HTML + CSS + JavaScript puro, Tailwind via CDN) com uma "referência virtual" para cada loja ao redor do Maior Cajueiro do Mundo, em Pirangi do Norte (RN). Não precisa de servidor nem de build: funciona direto no **GitHub Pages**.

## Estrutura

```
index.html              Galeria: lista, busca, filtro por categoria e "aberto agora"
loja.html               Modelo da página de loja (também aceita loja.html?id=mm-artesanato)
<id>/index.html         Geradas por gerar-paginas.js: URL limpa, ex. /mm-artesanato
gerar-paginas.js        Gera as pastas acima e o sw-lista.js (PWA) a partir de data/lojas/index.js
manifest.webmanifest    Dados do app instalável
sw.js, sw-lista.js      Service worker (offline) e sua lista de arquivos
img/                    Ícones do app
css/estilo.css          Estilos complementares
js/comum.js             Utilitários (WhatsApp, horário, ilustrações)
js/modulos.js           Recursos: rádio, vitrine, fotos, informações, bot
js/app-galeria.js       Lógica da página inicial
js/app-loja.js          Monta a página da loja conforme os recursos cadastrados
data/lojas/index.js     Lista dos ids das lojas exibidas
data/lojas/<id>.js      Um arquivo por loja (dados + recursos)
```

## Publicar no GitHub Pages

1. Crie um repositório e envie estes arquivos para a raiz (branch `main`).
2. Em **Settings → Pages**, escolha *Deploy from a branch*, branch `main`, pasta `/ (root)`.
3. O site fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

Para testar localmente **não precisa de servidor**: abra o `index.html` com duplo clique no navegador (os dados são arquivos `.js`, que funcionam em `file://`). A única exceção é `produtosUrl` (JSON externo opcional da vitrine), que exige http(s); se falhar, a vitrine usa a lista embutida.

## Cadastrar uma nova loja

1. Copie `data/lojas/mm-artesanato.js` para `data/lojas/<id-da-loja>.js` (id em minúsculas, sem espaços: `a-z`, `0-9`, `-`).
2. Edite os dados e **remova os recursos que a loja não tem**.
3. Acrescente o id em `data/lojas/index.js`.
4. Rode `node gerar-paginas.js` (cria a pasta `<id>/index.html`, que dá a URL limpa `seudominio.com.br/<id>`) e envie a nova pasta ao GitHub.

O arquivo da loja é `Galeria.registrar({ ... })`: o conteúdo entre chaves segue o formato JSON (aspas duplas, sem vírgula sobrando).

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

## App instalável (PWA)

O site é um PWA: no Android/Chrome/Edge aparece o botão **Instalar app**; no iPhone, Safari › Compartilhar › *Adicionar à Tela de Início*. Funciona offline com o que o visitante já abriu (a rádio precisa de internet).

- `manifest.webmanifest`: nome, cores e ícones (`img/`).
- `sw.js`: service worker (cache offline). Só funciona em **HTTPS** ou `localhost` (GitHub Pages com domínio próprio serve HTTPS; ative *Enforce HTTPS* em Settings › Pages).
- `sw-lista.js`: gerado por `node gerar-paginas.js`, com a lista de arquivos e a versão do cache. **Sempre rode o gerador antes de publicar alterações**, senão os visitantes continuam vendo a versão antiga guardada.
- Para testar o PWA localmente: `python3 -m http.server` e abra `http://localhost:8000` (em `file://` o service worker não roda, mas o site funciona normalmente).

## Preview ao compartilhar (WhatsApp, Instagram, etc.)

- Domínio e dados gerais do site: `data/site.json` (`url` precisa ser o endereço final, com https).
- Imagem de cada loja: salve `img/compartilhar/<id>.jpg` (**1200×630 px, JPG, até ~300 KB**). Ou aponte outra com o campo `imagemCompartilhar` no arquivo da loja.
- Imagem da página inicial: `img/compartilhar/galeria.jpg` (também escrita à mão no `<head>` do `index.html`).
- Depois de trocar imagens ou textos: `node gerar-paginas.js`, publicar, e forçar a releitura em developers.facebook.com/tools/debug (o WhatsApp guarda o preview antigo em cache).
- `ferramentas/gerar-imagens-compartilhar.py` (opcional) cria imagens padrão com o nome da loja.

## Observações

- As lojas "EXEMPLO" são fictícias: apague os arquivos e tire os ids do `index.js` antes de publicar.
- Os dados são públicos. Não coloque nada sensível neles.
- Rádios Zeno: o navegador só toca streams em HTTPS e após um clique do visitante.
