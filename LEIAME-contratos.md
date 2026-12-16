# Contratos dos recursos de cada loja

Cada loja tem, no seu `parceiros/<loja>/loja.json`, um bloco `contratos` dizendo **até quando** cada recurso foi contratado:

```json
"contratos": {
  "catalogo": { "ate": "2027-06-30" },
  "bot":      { "ate": "2027-03-31", "ref": "PIX-9F3A21", "atualizadoEm": "2026-12-15" }
}
```

## Regras

| Campo | Para que serve |
|---|---|
| `ate` | **Único campo que o site lê.** Data `AAAA-MM-DD`. O recurso funciona até o **fim desse dia** (fuso da loja). |
| `ref`, `atualizadoEm` | Livres, só para auditoria (ID do Pix, nº do pedido, quem/quando alterou). O site ignora. Pode criar outros. |

- Recurso na lista de pagos **sem** `contratos.<recurso>` (ou com `ate` vencido ou inválido) fica bloqueado.
- **Restabelecer um recurso = colocar uma data futura em `ate`.** Nada mais precisa ser mexido.
- O **catálogo** não some quando vence: passa a mostrar só os 5 primeiros itens (limite do plano grátis, em `LIMITE_CATALOGO_SEM_CONTRATO`, no `js/contratos.js`).
- Recursos controlados (lista única em `js/contratos.js`, constante `RECURSOS`): `catalogo`, `loja`, `carrinho`, `bot`, `webradio`, `agendamento`, `video`, `regiao`, `destaque`, `proximidade`, `enderecoVerificado`.
- Um recurso fora da lista é sempre liberado. Para uma loja ter lista própria, acrescente `"recursosPagos": [...]` no `loja.json` dela (opcional).
- Contrato "sem prazo": use uma data distante, como `2099-12-31`.
- Loja grátis: `"contratos": {}`.

Sugestão ao renovar: se ainda está vigente, `ate` novo = `ate` atual + período (o cliente não perde dias); se já venceu, `ate` novo = hoje + período.

## Três jeitos de editar (todos mexem só em `contratos.<recurso>.ate`)

**1. À mão, no GitHub.** Abra `parceiros/<loja>/loja.json`, clique no lápis, troque a data e faça *Commit*. Em poucos minutos o GitHub Pages publica; o navegador do cliente já lê o arquivo sem cache.

**2. Formulário / Pix via Google Apps Script.** O script recebe o pagamento confirmado, lê o `loja.json` pela API do GitHub, altera `ate` e grava de volta. Exemplo (**não foi testado**; ajuste `USUARIO/REPO` e guarde o token em *Propriedades do script*, nunca no código):

```js
function renovar(slug, recurso, meses, ref) {
  const TOKEN = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  const url = 'https://api.github.com/repos/USUARIO/REPO/contents/parceiros/' + slug + '/loja.json';
  const h = { Authorization: 'Bearer ' + TOKEN, Accept: 'application/vnd.github+json' };

  const arq = JSON.parse(UrlFetchApp.fetch(url, { headers: h }).getContentText());
  const loja = JSON.parse(Utilities.newBlob(Utilities.base64Decode(arq.content.replace(/\n/g, ''))).getDataAsString('UTF-8'));

  const hoje = Utilities.formatDate(new Date(), 'America/Recife', 'yyyy-MM-dd');
  const atual = (loja.contratos && loja.contratos[recurso] && loja.contratos[recurso].ate) || '';
  const base = atual > hoje ? atual : hoje;                       // não perde os dias que sobram
  const d = new Date(base + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + meses);

  loja.contratos = loja.contratos || {};
  loja.contratos[recurso] = { ate: d.toISOString().slice(0, 10), ref: ref, atualizadoEm: hoje };

  UrlFetchApp.fetch(url, { method: 'put', headers: h, contentType: 'application/json', payload: JSON.stringify({
    message: 'Renova ' + recurso + ' de ' + slug + ' até ' + loja.contratos[recurso].ate,
    content: Utilities.base64Encode(JSON.stringify(loja, null, 2), Utilities.Charset.UTF_8),
    sha: arq.sha }) });                                            // sha: o GitHub recusa se o arquivo mudou no meio do caminho
}
```

Se o `sha` não bater (alguém editou ao mesmo tempo), a gravação é recusada; é só tentar de novo. Observação: `JSON.stringify` reescreve o arquivo inteiro com recuo padrão (as listas curtas deixam de ficar em uma linha); o conteúdo continua igual.

**3. Ferramenta de consulta** (só lê, não altera):

```
python3 ferramentas/contratos.py                 # situação de tudo
python3 ferramentas/contratos.py --vencendo 30   # vencidos + que vencem em 30 dias
python3 ferramentas/contratos.py mm-artesanato       # uma loja
```

Também aponta data mal escrita, recurso inexistente e `slug` diferente do nome da pasta. Rode antes de publicar.

## O que o lojista vê

- Recurso vencido: a página mostra "terminou em dd/mm/aaaa; quando o lojista renovar, volta a funcionar".
- Em **Sou o dono**: lista "Seus recursos" (ativo até…, vence em N dias, vencido em…, não contratado) e o botão **Renovar recursos**, que já monta a mensagem para o WhatsApp da equipe com os recursos vencidos ou prestes a vencer.

## Limite importante

O site é estático: a data é conferida **no navegador de quem visita**, com o relógio dele e o JSON é público. Isso serve para ligar e desligar recursos de forma honesta, não é proteção contra alguém determinado. Se um dia houver conteúdo que não possa ser exposto, ele precisa de um servidor.

O parâmetro `?plano=pago` / `?plano=gratis` (teste) agora só funciona em `localhost` ou arquivo local; no site publicado é ignorado.

## Fotos no catálogo

Se o item tem `"imagem": "caminho/da/foto.jpg"` no `loja.json`, o catálogo mostra a foto (toque para ampliar). Sem `imagem`, a linha continua só de texto.

- Guarde a foto no próprio site, por ex. `parceiros/<loja>/img/castanha.jpg`, e use esse caminho (a partir da raiz do site). Também funcionam imagem embutida (`data:image/...;base64,`) e endereço `https` de outro site (ex.: Cloudinary). Atenção: com endereço de outro site, o visitante conecta a esse site, que recebe o IP dele. Para bloquear, `IMAGEM_DE_OUTRO_SITE = false` em `paginas/catalogo.html`.
- Só aparece com o catálogo completo contratado (o plano grátis é só texto). Para mostrar foto também no grátis, ponha `FOTO_SO_COM_CONTRATO = false` em `paginas/catalogo.html`.
- Se o arquivo não existir, a foto some e a linha volta a ser só texto.

## Fonte e telas

- A fonte Inter fica em `fontes/` (licença OFL incluída) e é carregada por `css/fonte.css`: nada é pedido ao Google.
- `css/responsivo.css` controla celular (até 719px), tablet (720px+) e computador (1100px+). Cada página limita a largura com `--larg-teto`.

## Destaque na página inicial

"Lojas Destaques" (a faixa de círculos no topo da home) é um recurso contratado como os outros: a loja só aparece lá se tiver `contratos.destaque.ate` com data de hoje ou futura. O campo antigo `"destaque"` do `lojas.json` foi removido e não vale mais.

```json
"contratos": {
  "destaque": { "ate": "2027-03-31", "ref": "PIX-XXXX", "atualizadoEm": "2026-12-16" }
}
```

- Sem a data, ou vencida, a loja continua na lista normal da home, só sai dos destaques. Se nenhuma loja tiver destaque vigente, a faixa some.
- Diferente dos outros recursos, o destaque **sempre** exige contrato, mesmo que a loja tenha `recursosPagos` próprio.
- A home lê o `loja.json` de cada loja para conferir a data, então não há segunda data para manter em outro lugar.
- Aparece em "Seus recursos" do lojista, e o `contratos.py` lista como os demais.

## Selos e etiquetas da home (todos por data)

Nada na home é mais "ligado" por `true` no `lojas.json`. Tudo vem do `contratos` do `loja.json` de cada loja, e some quando a data vence:

| Recurso (`contratos.<recurso>.ate`) | O que aparece |
|---|---|
| `destaque` | A loja entra na faixa "Lojas Destaques" |
| `catalogo` | Etiqueta "Catálogo disponível" no cartão da loja (além do catálogo completo) |
| `proximidade` | Selo laranja **Junto ao Cajueiro** (loja colada no Maior Cajueiro do Mundo), na home e na página da loja |
| `enderecoVerificado` | Selo azul **Endereço verificado**, na home, na página da loja e no painel Endereço. O `ate` é até quando vale a conferência |

Os três últimos sempre exigem contrato, mesmo que a loja tenha `recursosPagos` próprio. Para criar outro selo, acrescente uma linha em `RECURSOS` e outra em `SELOS` (ambos em `js/contratos.js`).


## Termos de uso e Política de privacidade

`termos.html` e `politica.html` (estilo em `css/legal.css`). Os links que já existiam (home, cadastro, páginas das lojas) passam a funcionar.

- **Antes de publicar**, procure por `PREENCHER` (aparecem em amarelo): nome/razão social, CNPJ/CPF, e-mail, encarregado, foro, política de reembolso e prazo de guarda dos avisos do Telegram.
- A política descreve o que o site faz **hoje**, inclusive o `js/rastreador-visitas.js`. Se mudar o rastreador, atualize os itens 2.1, 4 e 5 da política.
- Texto-base, não substitui revisão de advogado.
