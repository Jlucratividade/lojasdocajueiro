#!/usr/bin/env python3
"""
Gera as páginas PÚBLICAS (para o Google) de cada loja, o sitemap.xml e o robots.txt.

  python3 ferramentas/gerar_paginas.py              # gera/atualiza tudo
  python3 ferramentas/gerar_paginas.py --verificar  # não grava; sai com 1 se algo estiver desatualizado
  python3 ferramentas/gerar_paginas.py --hoje 2027-07-01   # simular outra data (contratos vencidos)

Cada loja (parceiros/<loja>/loja.json) ganha  parceiro/<loja>/index.html , que qualquer hospedagem estática
serve em  https://SEU-DOMINIO/parceiro/<loja>/  (sem .html; sem a barra final o servidor completa). É a URL
CANÔNICA da loja: tem o conteúdo da loja já no HTML (título, descrição, endereço, horários,
dados estruturados), então o Google lê sem precisar rodar JavaScript.

A URL OPERACIONAL (/parceiro?p=<loja>) continua sendo a loja interativa (carrinho, catálogo...).
Todos os botões desta página pública levam a ela; a operacional aponta de volta para esta
como canônica (rel=canonical), então não há conteúdo duplicado e nenhum redirecionamento.

O que a página mostra respeita os contratos (js/contratos.js) NA DATA DA GERAÇÃO. Por isso o
gerador roda sozinho a cada mudança de loja.json e uma vez por dia (.github/workflows/gerar-paginas.yml).

Para uma loja NÃO ter página pública, ponha  "publicar": false  no loja.json dela.
Só lê js/comum.js, js/contratos.js, lojas.json e parceiros/*/loja.json; só grava parceiro/*/index.html,
sitemap.xml, robots.txt e lojas-resumo.json (a versão leve que a HOME lê no lugar de cada loja.json).
"""
import argparse, glob, hashlib, html, json, os, re, sys
from datetime import date, datetime
from zoneinfo import ZoneInfo

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOMINIO_PADRAO = 'https://lojasdocajueiro.com.br'
SLUG_OK = re.compile(r'^[a-z0-9][a-z0-9-]*$')
MARCA = '<!-- Gerado por ferramentas/gerar_paginas.py. Não edite à mão: edite parceiros/{slug}/loja.json e rode o gerador. -->'
RODAPE = re.compile(r'\n<!-- gerado-em: (\d{4}-\d{2}-\d{2}) · conteudo: ([0-9a-f]{40}) -->\n?$')

esc = lambda s: html.escape(str(s if s is not None else ''), quote=True)
DIAS = [('seg', 'Segunda-feira', 'Monday'), ('ter', 'Terça-feira', 'Tuesday'), ('qua', 'Quarta-feira', 'Wednesday'),
        ('qui', 'Quinta-feira', 'Thursday'), ('sex', 'Sexta-feira', 'Friday'), ('sab', 'Sábado', 'Saturday'),
        ('dom', 'Domingo', 'Sunday')]


def ler(caminho):
    return open(os.path.join(RAIZ, caminho), encoding='utf-8').read()


def recursos_do_site():
    """Lista de recursos que exigem contrato: a mesma de js/contratos.js (uma única fonte da verdade)."""
    bloco = ler('js/contratos.js').split('const RECURSOS = {', 1)[1].split('};', 1)[0]
    return re.findall(r'^\s*(\w+):\s*\{\s*rotulo:', bloco, re.M)


def resumo_da_loja(loja, recursos):
    """O mínimo que a HOME precisa de cada loja (foto de perfil + contratos), no formato que as funções de
    js/contratos.js já entendem. Leva as datas \"ate\" cruas: quem decide o que está vigente é o navegador, no dia."""
    r = {}
    if loja.get('fusoHorario'): r['fusoHorario'] = loja['fusoHorario']
    perfil = (loja.get('imagens') or {}).get('perfil')
    if perfil: r['imagens'] = {'perfil': perfil}
    if isinstance(loja.get('recursosPagos'), list): r['recursosPagos'] = loja['recursosPagos']
    c = {k: {'ate': v['ate']} for k, v in (loja.get('contratos') or {}).items()
         if k in recursos and isinstance(v, dict) and v.get('ate')}
    if c: r['contratos'] = c
    return r


def codigo_zap():
    """Copia de js/comum.js o código que desmascara o WhatsApp (assim nunca fica diferente do original)."""
    txt = ler('js/comum.js')
    try:
        chave = re.search(r"^const _CHAVE_ZAP = .*;$", txt, re.M).group(0)
        so = re.search(r"^const _so = .*;$", txt, re.M).group(0)
        i = txt.index('function desmascararZap')
        fim = txt.index('\n}\n', i) + 3
        return f'{chave}\n{so}\n{txt[i:fim]}'.strip()
    except (AttributeError, ValueError):
        sys.exit('ERRO: não achei desmascararZap() em js/comum.js (o gerador copia essa função).')


def ativo(loja, recurso, hoje, recursos):
    """Mesma regra do site: recurso fora da lista de pagos é livre; senão precisa de contrato com 'ate' >= hoje."""
    if recurso not in loja.get('recursosPagos', recursos) and recurso != 'destaque':
        return True
    c = (loja.get('contratos') or {}).get(recurso) or {}
    try:
        return date.fromisoformat(c['ate']) >= hoje
    except Exception:
        return False


def preco(v):
    if not v: return 'Sob consulta'          # preço 0 ou ausente (ex.: encomendas): não mostrar "R$ 0,00"
    return 'R$ ' + f'{float(v):,.2f}'.replace(',', '#').replace('.', ',').replace('#', '.')


def encurtar(txt, n):
    txt = re.sub(r'\s+', ' ', txt or '').strip()
    return txt if len(txt) <= n else txt[:n - 1].rsplit(' ', 1)[0].rstrip(',;:.') + '…'


def hora_schema(h):
    return h  # "08:00" já é um horário válido para schema.org


def pagina(loja, entrada, dominio, hoje, recursos, zap):
    slug = loja['slug']
    nome = loja.get('nome') or slug
    galeria = loja.get('galeria') or 'Galeria do Cajueiro'
    e = loja.get('endereco') or {}
    imgs = loja.get('imagens') or {}
    url = f'{dominio}/parceiro/{slug}/'
    op = lambda extra='': f'../../parceiro?p={slug}{extra}'          # URL operacional (relativa: funciona em qualquer domínio)

    detalhe = entrada.get('detalhe') or entrada.get('categoria') or ''
    local = e.get('bairro') or e.get('cidade') or ''
    titulo = f'{nome} – {detalhe} em {local}' if detalhe and local else (f'{nome} em {local}' if local else nome)
    titulo = f'{titulo} | {galeria}'
    if len(titulo) > 72:
        titulo = f'{nome} em {local} | {galeria}' if local else f'{nome} | {galeria}'
    descricao = encurtar(loja.get('descricaoCurta') or (loja.get('descricao') or '').split('\n\n')[0], 158)
    og_img = imgs.get('fachada') or imgs.get('perfil') or f'{dominio}/img/compartilhar/galeria.jpg'

    # ---------- dados estruturados (JSON-LD) ----------
    ld = {'@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': url + '#loja', 'name': nome, 'url': url}
    if descricao: ld['description'] = descricao
    fotos = [i for i in (imgs.get('fachada'), imgs.get('perfil')) if i]
    if fotos: ld['image'] = fotos
    if e:
        ld['address'] = {'@type': 'PostalAddress', 'addressCountry': 'BR',
                         'streetAddress': ', '.join(x for x in (e.get('logradouro'), e.get('numero')) if x),
                         'addressLocality': e.get('cidade', ''), 'addressRegion': e.get('uf', ''), 'postalCode': e.get('cep', '')}
        if e.get('lat') is not None and e.get('lng') is not None:
            ld['geo'] = {'@type': 'GeoCoordinates', 'latitude': e['lat'], 'longitude': e['lng']}
    H = loja.get('horarios') or {}
    espec = [{'@type': 'OpeningHoursSpecification', 'dayOfWeek': en, 'opens': hora_schema(H[k][0]), 'closes': hora_schema(H[k][1])}
             for k, _pt, en in DIAS if H.get(k)]
    if espec: ld['openingHoursSpecification'] = espec
    regiao_ok = ativo(loja, 'regiao', hoje, recursos)
    locais = (loja.get('regiao') or {}).get('locais') or []
    if regiao_ok and locais: ld['areaServed'] = [{'@type': 'Place', 'name': x} for x in locais]
    redes = [r for r in (loja.get('redes') or []) if r.get('tipo') != 'whatsapp' and re.match(r'^https://[^/]+/.+', r.get('url') or '')]
    if redes: ld['sameAs'] = [r['url'] for r in redes]
    migalhas = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Início', 'item': dominio + '/'},
        {'@type': 'ListItem', 'position': 2, 'name': nome, 'item': url}]}
    jsonld = lambda o: json.dumps(o, ensure_ascii=False, indent=1).replace('</', '<\\/')

    # ---------- corpo ----------
    chips = []
    if entrada.get('categoria'): chips.append(esc(entrada['categoria']))
    if ativo(loja, 'proximidade', hoje, recursos): chips.append('Junto ao Cajueiro')
    if ativo(loja, 'enderecoVerificado', hoje, recursos): chips.append('Endereço verificado')
    chips_html = ''.join(f'<li>{c}</li>' for c in chips)

    botoes = [f'<a class="btn" href="{esc(op())}">Abrir a loja</a>']
    if loja.get('produtos'):
        botoes.append(f'<a class="btn sec" href="{esc(op("&pagina=catalogo"))}">Ver catálogo</a>')
    if loja.get('whatsapp'):
        msg = f'Olá! Vi a {nome} no site da {galeria} e gostaria de mais informações.\n\n— via {dominio.split("//")[-1]}'
        botoes.append(f'<a class="btn wa" href="{esc(op())}" data-zap="{esc(loja["whatsapp"])}" data-msg="{esc(msg)}">Falar pelo WhatsApp</a>')
    if e.get('lat') is not None and e.get('lng') is not None:
        botoes.append(f'<a class="btn sec" href="https://www.google.com/maps/search/?api=1&amp;query={e["lat"]},{e["lng"]}" target="_blank" rel="noopener">Como chegar</a>')

    secoes = []
    paragrafos = [p.strip() for p in (loja.get('descricao') or '').split('\n\n') if p.strip()]
    if paragrafos:
        secoes.append(f'<section><h2>Sobre a {esc(nome)}</h2>' + ''.join(f'<p>{esc(p)}</p>' for p in paragrafos) + '</section>')

    esp = loja.get('especialidades') or []
    if esp or loja.get('principaisProdutos'):
        s = '<section><h2>O que você encontra</h2>'
        if loja.get('principaisProdutos'): s += f'<p>{esc(loja["principaisProdutos"][:1].upper() + loja["principaisProdutos"][1:])}.</p>'
        if esp: s += '<ul class="chips">' + ''.join(f'<li>{esc(x)}</li>' for x in esp) + '</ul>'
        secoes.append(s + '</section>')

    prods = [p for p in (loja.get('produtos') or []) if p.get('disponivel') is not False and p.get('nome')]
    if prods:
        limite = 8 if ativo(loja, 'catalogo', hoje, recursos) else 3   # plano grátis: só os 3 primeiros, como no catálogo
        itens = ''.join(f'<li><span>{esc(p["nome"])}</span><b>{esc(preco(p.get("preco")))}</b></li>' for p in prods[:limite])
        mais = f'<p><a href="{esc(op("&pagina=catalogo"))}">Ver os {len(prods)} itens do catálogo →</a></p>' if len(prods) > limite else ''
        secoes.append(f'<section><h2>Alguns itens do catálogo</h2><ul class="itens">{itens}</ul>{mais}</section>')

    servs = [s for s in (loja.get('servicos') or []) if s.get('nome')]
    if servs and ativo(loja, 'agendamento', hoje, recursos):
        itens = ''.join(f'<li><span>{esc(s["nome"])}</span><b>{esc(preco(s.get("preco")))}</b></li>' for s in servs[:6])
        secoes.append(f'<section><h2>Oficinas e serviços</h2><ul class="itens">{itens}</ul></section>')

    if e:
        linha = ', '.join(x for x in (e.get('logradouro'), e.get('numero')) if x)
        cid = ', '.join(x for x in (e.get('bairro'), f'{e.get("cidade", "")}/{e.get("uf", "")}'.strip('/')) if x)
        s = f'<section><h2>Endereço</h2><address>{esc(linha)}<br>{esc(cid)}'
        if e.get('cep'): s += f'<br>CEP {esc(e["cep"])}'
        s += '</address>'
        if e.get('referencia'): s += f'<p>{esc(e["referencia"])}.</p>'
        secoes.append(s + '</section>')

    if any(H.get(k) is not None or k in H for k, _p, _e in DIAS):
        linhas = ''.join(f'<tr><th scope="row">{pt}</th><td>' + (f'{esc(H[k][0])} às {esc(H[k][1])}' if H.get(k) else 'Fechado') + '</td></tr>'
                         for k, pt, _en in DIAS)
        secoes.append(f'<section><h2>Horário de funcionamento</h2><table>{linhas}</table></section>')

    if regiao_ok and (loja.get('regiao') or {}).get('texto'):
        s = f'<section><h2>Região de entrega</h2><p>{esc(loja["regiao"]["texto"])}</p>'
        if locais: s += '<ul class="chips">' + ''.join(f'<li>{esc(x)}</li>' for x in locais) + '</ul>'
        secoes.append(s + '</section>')

    if redes:
        secoes.append('<section><h2>Redes sociais</h2><ul class="links">' + ''.join(
            f'<li><a href="{esc(r["url"])}" target="_blank" rel="noopener me">{esc(r.get("rotulo") or r.get("tipo") or r["url"])}</a></li>' for r in redes) + '</ul></section>')

    capa = f'<img class="capa" src="{esc(imgs["fachada"])}" alt="Fachada da {esc(nome)}" width="1200" height="675" fetchpriority="high">' if imgs.get('fachada') else ''
    avatar = f'<img class="avatar" src="{esc(imgs["perfil"])}" alt="Logo da {esc(nome)}" width="84" height="84" loading="lazy">' if imgs.get('perfil') else ''

    return f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(titulo)}</title>
<meta name="description" content="{esc(descricao)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="{esc(url)}">
<meta name="theme-color" content="#0f5f4d">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="{esc(galeria)}">
<meta property="og:url" content="{esc(url)}">
<meta property="og:title" content="{esc(titulo)}">
<meta property="og:description" content="{esc(descricao)}">
<meta property="og:image" content="{esc(og_img)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="../../manifest.webmanifest">
<link rel="apple-touch-icon" href="../../img/apple-touch-icon.png">
<link rel="icon" type="image/png" href="../../img/icone-192.png">
<link rel="preload" href="../../fontes/inter-latin-wght.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../../css/fonte.css?v=2">
<script type="application/ld+json">
{jsonld(ld)}
</script>
<script type="application/ld+json">
{jsonld(migalhas)}
</script>
<style>
:root{{--verde:#0f5f4d;--verde-esc:#0b4a3c;--verde-claro:#e4f5ea;--verde-txt:#1b7a43;--bg:#eceff0;--txt:#1c2421;--mut:#66716c;--linha:#dfe5e2;--wa:#1fa855}}
*{{box-sizing:border-box}}html,body{{margin:0}}
body{{font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#d9dedc;color:var(--txt);font-size:16px;line-height:1.55}}
a{{color:var(--verde)}}img{{max-width:100%;display:block}}
.topo{{background:var(--verde);color:#fff;padding:12px 16px}}
.topo a{{color:#fff;text-decoration:none;font-weight:700;font-size:17px}}
.app{{max-width:720px;margin:0 auto;background:var(--bg);min-height:100vh;box-shadow:0 0 40px rgba(0,0,0,.15);padding-bottom:28px}}
.mig{{padding:12px 16px 0;font-size:13px;color:var(--mut)}}.mig a{{color:var(--mut)}}
.capa{{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;margin-top:12px;background:#efe3cc}}
.cab{{display:flex;gap:14px;align-items:flex-end;padding:0 16px;margin-top:-34px;position:relative}}
.avatar{{width:84px;height:84px;border-radius:50%;border:4px solid #fff;object-fit:cover;background:#efe3cc;flex:none}}
.cab div{{padding-bottom:4px;min-width:0}}
h1{{margin:0;font-size:24px;line-height:1.2}}
.slogan{{margin:2px 0 0;color:var(--mut)}}
.sem-capa{{padding:16px 16px 0}}
.chips{{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:6px}}
.chips li{{background:var(--verde-claro);color:var(--verde-txt);font-size:13px;font-weight:500;padding:3px 11px;border-radius:999px}}
.acoes{{display:flex;flex-wrap:wrap;gap:10px;padding:16px}}
.btn{{flex:1 1 150px;min-height:46px;display:grid;place-items:center;padding:0 16px;border-radius:999px;background:var(--verde);color:#fff;text-decoration:none;font-weight:600;text-align:center}}
.btn.sec{{background:#fff;color:var(--verde);border:1px solid var(--linha)}}.btn.wa{{background:var(--wa)}}
section{{background:#fff;margin:10px 16px;padding:16px;border-radius:16px}}
h2{{margin:0 0 8px;font-size:17px}}p{{margin:0 0 10px}}section>p:last-child{{margin-bottom:0}}
address{{font-style:normal}}
table{{width:100%;border-collapse:collapse}}th{{text-align:left;font-weight:500}}td{{text-align:right}}th,td{{padding:6px 0;border-bottom:1px solid var(--linha)}}tr:last-child>*{{border:0}}
.itens,.links{{list-style:none;margin:0;padding:0}}.itens li{{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--linha)}}.itens li:last-child{{border:0}}
.links li{{padding:4px 0}}
footer{{padding:8px 16px 0;text-align:center;font-size:13px}}footer a{{margin:0 6px;text-decoration:none}}
.btn:focus-visible,a:focus-visible{{outline:3px solid #2ee66b;outline-offset:2px}}
</style>
</head>
<body>
{MARCA.format(slug=slug)}
<div class="topo"><a href="../../">{esc(galeria)}</a></div>
<main class="app">
<nav class="mig" aria-label="Você está em"><a href="../../">Início</a> › Lojas › <span aria-current="page">{esc(nome)}</span></nav>
{capa}
<header class="{'cab' if capa else 'sem-capa cab'}" style="{'' if capa else 'margin-top:0'}">
{avatar}
<div><h1>{esc(nome)}</h1>{f'<p class="slogan">{esc(loja["slogan"])}</p>' if loja.get('slogan') else ''}</div>
</header>
{f'<ul class="chips" style="padding:0 16px">{chips_html}</ul>' if chips_html else ''}
<div class="acoes">{''.join(botoes)}</div>
{chr(10).join(secoes)}
<footer><a href="../../cadastro.html">Cadastre sua loja</a><a href="../../termos.html">Termos de uso</a><a href="../../politica.html">Política de privacidade</a></footer>
</main>
<script>
{zap}
(function () {{
  var b = document.querySelector('[data-zap]'); if (!b) return;
  var n = desmascararZap(b.getAttribute('data-zap'));
  if (!n) return;                       // sem número válido: o botão continua levando à loja
  b.href = 'https://wa.me/' + n + '?text=' + encodeURIComponent(b.getAttribute('data-msg'));
  b.target = '_blank'; b.rel = 'noopener';
}})();
</script>
<script src="../../js/rastreador-visitas.js"></script>
</body>
</html>
'''


def sitemap(urls, dominio):
    linhas = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
              f'  <url><loc>{esc(dominio)}/</loc></url>']
    for loc, mod in urls:
        linhas.append(f'  <url><loc>{esc(loc)}</loc><lastmod>{mod}</lastmod></url>')
    return '\n'.join(linhas + ['</urlset>', ''])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--verificar', action='store_true', help='não grava nada; sai com código 1 se algo estiver desatualizado')
    ap.add_argument('--hoje', metavar='AAAA-MM-DD', help='simular outra data')
    ap.add_argument('--dominio', default=os.environ.get('SITE_DOMINIO', DOMINIO_PADRAO), help=f'padrão: {DOMINIO_PADRAO}')
    a = ap.parse_args()
    dominio = a.dominio.rstrip('/')
    recursos = recursos_do_site()
    zap = codigo_zap()
    lojas_home = {l.get('slug'): l for l in json.load(open(os.path.join(RAIZ, 'lojas.json'), encoding='utf-8')).get('lojas', [])}
    pasta = os.path.join(RAIZ, 'parceiro')
    desatualizado, erros, urls, slugs, resumos = [], [], [], set(), {}

    for caminho in sorted(glob.glob(os.path.join(RAIZ, 'parceiros', '*', 'loja.json'))):
        slug = os.path.basename(os.path.dirname(caminho))
        try: loja = json.load(open(caminho, encoding='utf-8'))
        except json.JSONDecodeError as ex:
            erros.append(f'{slug}: JSON inválido ({ex})'); continue
        if loja.get('slug') != slug or not SLUG_OK.match(slug):
            erros.append(f'{slug}: "slug" ({loja.get("slug")}) diferente do nome da pasta, ou com caracteres inválidos'); continue
        resumos[slug] = resumo_da_loja(loja, recursos)       # a home lista todas as lojas do lojas.json, publicadas ou não
        if loja.get('publicar') is False:
            print(f'  (pulada)  {slug}: "publicar": false'); continue
        hoje = date.fromisoformat(a.hoje) if a.hoje else datetime.now(ZoneInfo(loja.get('fusoHorario') or 'America/Recife')).date()
        corpo = pagina(loja, lojas_home.get(slug, {}), dominio, hoje, recursos, zap)
        sha = hashlib.sha1(corpo.encode('utf-8')).hexdigest()
        destino = os.path.join(pasta, slug, 'index.html')
        data = hoje.isoformat()
        if os.path.exists(destino):
            m = RODAPE.search(open(destino, encoding='utf-8').read())
            if m and m.group(2) == sha: data = m.group(1)      # conteúdo igual: a data de modificação não muda
            if not (m and m.group(2) == sha): desatualizado.append(destino)
        else:
            desatualizado.append(destino)
        slugs.add(slug)
        urls.append((f'{dominio}/parceiro/{slug}/', data))
        if not a.verificar:
            os.makedirs(os.path.dirname(destino), exist_ok=True)
            with open(destino, 'w', encoding='utf-8', newline='\n') as f:
                f.write(corpo + f'<!-- gerado-em: {data} · conteudo: {sha} -->\n')

    # páginas de lojas que saíram (e o formato antigo, parceiro/<loja>.html): só apaga o que tem a marca do gerador
    velhos = glob.glob(os.path.join(pasta, '*.html')) + [
        v for v in glob.glob(os.path.join(pasta, '*', 'index.html')) if os.path.basename(os.path.dirname(v)) not in slugs]
    for velho in velhos:
        if 'Gerado por ferramentas/gerar_paginas.py' in open(velho, encoding='utf-8').read():
            desatualizado.append(velho)
            if not a.verificar:
                os.remove(velho)
                pai = os.path.dirname(velho)
                if pai != pasta and not os.listdir(pai): os.rmdir(pai)

    linhas = [json.dumps(k, ensure_ascii=False) + ': ' + json.dumps(v, ensure_ascii=False, separators=(',', ':')) for k, v in sorted(resumos.items())]
    resumo_json = '{"lojas": {\n' + ',\n'.join(linhas) + '\n}}\n'      # uma loja por linha: diff pequeno no GitHub

    for nome, conteudo in (('sitemap.xml', sitemap(urls, dominio)),
                           ('lojas-resumo.json', resumo_json),
                           ('robots.txt', f'User-agent: *\nAllow: /\n\nSitemap: {dominio}/sitemap.xml\n')):
        destino = os.path.join(RAIZ, nome)
        atual = open(destino, encoding='utf-8').read() if os.path.exists(destino) else None
        if atual != conteudo:
            desatualizado.append(destino)
            if not a.verificar: open(destino, 'w', encoding='utf-8', newline='\n').write(conteudo)

    for e in erros: print('ERRO:', e)
    rel = lambda p: os.path.relpath(p, RAIZ)
    if a.verificar:
        for d in desatualizado: print('desatualizado:', rel(d))
        print('Tudo em dia.' if not desatualizado and not erros else f'{len(desatualizado)} arquivo(s) desatualizado(s).')
        sys.exit(1 if desatualizado or erros else 0)
    print(f'{len(slugs)} página(s) pública(s); {len(desatualizado)} arquivo(s) criado(s)/alterado(s).')
    for d in desatualizado: print('  ', rel(d))
    sys.exit(1 if erros else 0)


if __name__ == '__main__':
    main()
