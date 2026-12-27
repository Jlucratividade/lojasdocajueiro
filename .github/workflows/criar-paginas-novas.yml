#!/usr/bin/env python3
"""
Cria a página pública (parceiro/<loja>/index.html) das lojas GRATUITAS que ainda não têm uma.

  python3 ferramentas/criar_paginas_novas.py             # cria as que faltam
  python3 ferramentas/criar_paginas_novas.py --simular   # só mostra o que faria

SÓ CRIA. Nunca altera nem apaga uma página existente. A própria pasta é o registro do que já foi feito:
para refazer a página de uma loja, apague a pasta parceiro/<loja>/ e rode de novo.
Entram no sitemap-gratuitas.xml todas as páginas criadas por este script que ainda existirem.
Não mexe no sitemap.xml, que é do gerar_paginas.py.
"""
import argparse, json, os, re, sys, urllib.request
from datetime import datetime
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gerar_paginas import RAIZ, DOMINIO_PADRAO, SLUG_OK, esc, encurtar, codigo_zap   # reaproveita, sem alterar

MARCA = '<!-- Criado por ferramentas/criar_paginas_novas.py -->'
DATA = re.compile(r'<!-- criado-em: (\d{4}-\d{2}-\d{2}) -->')
GALERIA = 'Galeria do Cajueiro'
COLUNAS = 'slug,nome,slogan,categoria,subcategoria,bairro,rua,numero,cidade,telefone,tem_whatsapp,descricao,imagem,pagina,gratis'


def buscar_lojas():
    """Lê as lojas com o mesmo endereço e a mesma chave PÚBLICA que a HOME usa (index.html)."""
    home = open(os.path.join(RAIZ, 'index.html'), encoding='utf-8').read()
    url = re.search(r"const SUPABASE_URL = '(https://[^']+)'", home)
    chave = re.search(r"const SUPABASE_KEY = '(sb_publishable_[^']+)'", home)
    if not url or not chave:
        sys.exit('ERRO: não achei SUPABASE_URL / SUPABASE_KEY no index.html.')
    pedido = urllib.request.Request(f'{url[1]}/rest/v1/lojas?select={COLUNAS}&gratis=eq.true&order=slug',
                                    headers={'apikey': chave[1]})
    with urllib.request.urlopen(pedido, timeout=30) as r:
        return json.load(r)


def motivo_para_pular(l):
    slug = l.get('slug') or ''
    if not SLUG_OK.match(slug): return 'slug inválido'
    if l.get('gratis') is False: return 'loja paga'
    if os.path.exists(os.path.join(RAIZ, 'parceiros', slug)): return 'tem loja.json (cuidada pelo gerar_paginas.py)'
    if os.path.exists(os.path.join(RAIZ, 'parceiro', slug)) or os.path.exists(os.path.join(RAIZ, 'parceiro', slug + '.html')):
        return 'já tem página'
    pagina = l.get('pagina') or ''
    if pagina and 'parceiro?p=' not in pagina: return 'usa página própria em outro endereço'
    falta = [rotulo for campo, rotulo in (('nome', 'nome'), ('descricao', 'descrição'), ('rua', 'rua'), ('bairro', 'bairro'))
             if not str(l.get(campo) or '').strip()]
    if falta: return 'falta ' + ', '.join(falta)
    return ''


def montar(l, zap, hoje):
    slug, nome = l['slug'], l['nome'].strip()
    url = f'{DOMINIO_PADRAO}/parceiro/{slug}/'
    cidade = (l.get('cidade') or 'Parnamirim/RN').split('/')[0]
    tipo = (l.get('subcategoria') or l.get('categoria') or '').strip()
    titulo = f'{nome} – {tipo} em {l["bairro"]} | {GALERIA}' if tipo else f'{nome} em {l["bairro"]} | {GALERIA}'
    descricao = encurtar(l['descricao'], 158)
    rua = f'{l["rua"]}, {l.get("numero") or "s/n"}'
    foto = l.get('imagem') or ''
    na_galeria = f'../../?p={slug}'

    ld = {'@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': url + '#loja', 'name': nome, 'url': url,
          'description': descricao,
          'address': {'@type': 'PostalAddress', 'addressCountry': 'BR', 'streetAddress': rua,
                      'addressLocality': cidade, 'addressRegion': 'RN'}}
    if foto: ld['image'] = foto

    botoes = ''
    if l.get('tem_whatsapp') and l.get('telefone'):
        msg = f'Olá! Vi a {nome} no site da {GALERIA} e gostaria de mais informações.\n\n— via lojasdocajueiro.com.br'
        botoes += (f'<a class="btn wa" href="{esc(na_galeria)}" data-zap="{esc(l["telefone"])}" '
                   f'data-msg="{esc(msg)}">Falar pelo WhatsApp</a>')
    botoes += f'<a class="btn" href="{esc(na_galeria)}">Ver na Galeria</a>'

    return f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(titulo)}</title>
<meta name="description" content="{esc(descricao)}">
<link rel="canonical" href="{esc(url)}">
<meta name="theme-color" content="#0f5f4d">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:url" content="{esc(url)}">
<meta property="og:title" content="{esc(titulo)}">
<meta property="og:description" content="{esc(descricao)}">
<meta property="og:image" content="{esc(foto or DOMINIO_PADRAO + '/img/compartilhar/galeria.jpg')}">
<link rel="icon" type="image/png" href="../../img/icone-192.png">
<link rel="stylesheet" href="../../css/fonte.css?v=2">
<script type="application/ld+json">
{json.dumps(ld, ensure_ascii=False, indent=1).replace('</', '<' + chr(92) + '/')}
</script>
<style>
*{{box-sizing:border-box}}
body{{margin:0;font-family:Inter,system-ui,sans-serif;background:#eceff0;color:#1c2421;line-height:1.55}}
.topo{{background:#0f5f4d;padding:12px 16px}}.topo a{{color:#fff;text-decoration:none;font-weight:700}}
main{{max-width:720px;margin:0 auto;padding:16px}}
section{{background:#fff;padding:16px;border-radius:16px;margin-bottom:12px}}
img{{width:100%;max-height:360px;object-fit:cover;border-radius:16px;margin-bottom:12px}}
h1{{margin:0;font-size:24px;line-height:1.2}}h2{{margin:0 0 8px;font-size:17px}}p{{margin:8px 0 0}}address{{font-style:normal}}
.btn{{display:block;margin-bottom:10px;padding:12px;border-radius:999px;background:#0f5f4d;color:#fff;text-align:center;text-decoration:none;font-weight:600}}
.btn.wa{{background:#1fa855}}
footer{{text-align:center;font-size:13px}}footer a{{margin:0 6px;color:#0f5f4d}}
</style>
</head>
<body>
{MARCA}
<div class="topo"><a href="../../">{GALERIA}</a></div>
<main>
{f'<img src="{esc(foto)}" alt="{esc(nome)}">' if foto else ''}
<section><h1>{esc(nome)}</h1>{f'<p>{esc(l["slogan"])}</p>' if l.get('slogan') else ''}{f'<p><small>{esc(tipo)}</small></p>' if tipo else ''}<p>{esc(l['descricao'])}</p></section>
{botoes}
<section><h2>Endereço</h2><address>{esc(rua)}<br>{esc(l['bairro'])}, {esc(cidade)}/RN</address></section>
<footer><a href="../../cadastro.html">Cadastre sua loja</a><a href="../../termos.html">Termos de uso</a><a href="../../politica.html">Política de privacidade</a></footer>
</main>
<script>
{zap}
(function () {{
  var b = document.querySelector('[data-zap]'); if (!b) return;
  var n = desmascararZap(b.getAttribute('data-zap'));
  if (!n) return;
  b.href = 'https://wa.me/' + n + '?text=' + encodeURIComponent(b.getAttribute('data-msg'));
  b.target = '_blank'; b.rel = 'noopener';
}})();
</script>
<script src="../../js/rastreador-visitas.js"></script>
</body>
</html>
<!-- criado-em: {hoje} -->
'''


def atualizar_sitemap():
    pasta = os.path.join(RAIZ, 'parceiro')
    linhas = []
    for slug in sorted(os.listdir(pasta)) if os.path.isdir(pasta) else []:
        arq = os.path.join(pasta, slug, 'index.html')
        if not os.path.isfile(arq): continue
        txt = open(arq, encoding='utf-8').read()
        if MARCA not in txt: continue
        m = DATA.search(txt)
        mod = f'<lastmod>{m[1]}</lastmod>' if m else ''
        linhas.append(f'  <url><loc>{DOMINIO_PADRAO}/parceiro/{slug}/</loc>{mod}</url>')
    destino = os.path.join(RAIZ, 'sitemap-gratuitas.xml')
    if not linhas and not os.path.exists(destino): return
    novo = '\n'.join(['<?xml version="1.0" encoding="UTF-8"?>',
                      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', *linhas, '</urlset>', ''])
    if not os.path.exists(destino) or open(destino, encoding='utf-8').read() != novo:
        open(destino, 'w', encoding='utf-8', newline='\n').write(novo)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--simular', action='store_true', help='não grava nada')
    ap.add_argument('--arquivo', help='testar com um JSON local em vez do Supabase')
    a = ap.parse_args()
    try:
        lojas = json.load(open(a.arquivo, encoding='utf-8')) if a.arquivo else buscar_lojas()
    except Exception as ex:
        sys.exit(f'ERRO ao ler as lojas: {ex}. Nada foi alterado.')

    zap, hoje = codigo_zap(), datetime.now(ZoneInfo('America/Recife')).date().isoformat()
    criadas = 0
    for l in lojas:
        motivo = motivo_para_pular(l)
        if motivo:
            print(f'  pulada  {l.get("slug")}: {motivo}'); continue
        corpo = montar(l, zap, hoje)
        if not a.simular:
            pasta = os.path.join(RAIZ, 'parceiro', l['slug'])
            os.makedirs(pasta)
            with open(os.path.join(pasta, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
                f.write(corpo)
        criadas += 1
        print(f'  {"criaria" if a.simular else "criada"}  {DOMINIO_PADRAO}/parceiro/{l["slug"]}/')
    if not a.simular: atualizar_sitemap()
    print(f'{len(lojas)} loja(s) lida(s), {criadas} página(s) {"a criar" if a.simular else "criada(s)"}.')


if __name__ == '__main__':
    main()
