#!/usr/bin/env python3
"""OPCIONAL: gera as imagens de preview (1200x630) para as lojas que ainda não têm foto própria.
Requer: pip install playwright && playwright install chromium, e as fontes Caveat/Lora/Nunito instaladas
(ou passe a pasta delas em FONTES=/caminho). Uso, a partir da raiz do projeto:
    python3 ferramentas/gerar-imagens-compartilhar.py [id-da-loja ...]
Sem argumentos, gera para todas as lojas e para a galeria. Não sobrescreve nada se você preferir usar
suas próprias fotos: basta salvar a sua em img/compartilhar/<id>.jpg."""
import base64, glob, json, os, subprocess, sys
from playwright.sync_api import sync_playwright

RAIZ = os.getcwd()
FONTES = os.environ.get('FONTES', '')

def b64(arq):
    return base64.b64encode(open(arq, 'rb').read()).decode()

def fonte(familia, peso, estilo, padrao):
    achados = glob.glob(os.path.join(FONTES, f'**/{padrao}'), recursive=True) if FONTES else []
    if not achados: return ''
    return f"@font-face{{font-family:'{familia}';font-weight:{peso};font-style:{estilo};src:url(data:font/woff2;base64,{b64(achados[0])}) format('woff2')}}"

CSS_FONTES = ''.join([
    fonte('Caveat', 700, 'normal', 'caveat-latin-700-normal.woff2'),
    fonte('Lora', 400, 'italic', 'lora-latin-400-italic.woff2'),
    fonte('Lora', 600, 'normal', 'lora-latin-600-normal.woff2'),
    fonte('Nunito', 700, 'normal', 'nunito-latin-700-normal.woff2'),
])

# Lê as lojas com node (os arquivos de dados são .js)
js = """
const fs=require('fs'),vm=require('vm');const G={ids:[],lojas:{},registrar(l){this.lojas[l.id]=l}};
const run=f=>vm.runInNewContext(fs.readFileSync(f,'utf8'),{Galeria:G});run('data/lojas/index.js');
G.ids.forEach(i=>run('data/lojas/'+i+'.js'));console.log(JSON.stringify(G.ids.map(i=>G.lojas[i])));"""
lojas = json.loads(subprocess.check_output(['node', '-e', js], cwd=RAIZ))
alvos = sys.argv[1:]
itens = [l for l in lojas if not alvos or l['id'] in alvos]
if not alvos or 'galeria' in alvos:
    itens.append({'id': 'galeria', 'nome': 'Galeria do Cajueiro', 'slogan': 'As lojas do Maior Cajueiro do Mundo, agora online',
                  'categoria': 'Pirangi do Norte • RN', 'icone': 'caju'})

comum = open(os.path.join(RAIZ, 'js/comum.js'), encoding='utf-8').read()

def pagina(l):
    return f"""<html><head><meta charset="utf-8"><style>{CSS_FONTES}
    *{{box-sizing:border-box;margin:0}}
    body{{width:1200px;height:630px;background:#f4efe6;background-image:radial-gradient(rgba(92,58,33,.06) 1px,transparent 0);background-size:24px 24px;
      font-family:'Nunito',sans-serif;color:#5C3A21;display:flex;align-items:center;padding:48px}}
    .moldura{{width:100%;height:100%;border:4px dashed rgba(92,58,33,.3);border-radius:48px;background:rgba(232,223,209,.7);
      display:flex;align-items:center;gap:56px;padding:0 64px}}
    .txt{{flex:1}} .cat{{font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#6B8E6E;font-size:24px}}
    h1{{font-family:'Caveat',cursive;font-weight:700;font-size:{ '112' if len(l['nome'])<=18 else '88' }px;line-height:1;margin:14px 0 18px}}
    .slogan{{font-family:'Lora',serif;font-style:italic;font-size:34px;color:#8c5a36;line-height:1.3}}
    .marca{{margin-top:34px;display:inline-block;background:#5C3A21;color:#f4efe6;font-weight:700;font-size:22px;padding:10px 22px;border-radius:999px}}
    .arte{{width:380px;height:380px;border-radius:44px;overflow:hidden;border:4px solid rgba(92,58,33,.2);box-shadow:0 20px 40px -10px rgba(92,58,33,.3);flex:none;background:#efe6d5}}
    .arte img{{width:100%;height:100%;object-fit:cover}}
    </style></head><body><div class="moldura"><div class="txt">
      <p class="cat">{l.get('categoria','Loja')}</p><h1>{l['nome'].replace(' (EXEMPLO)','')}</h1>
      <p class="slogan">{l.get('slogan','')}</p><span class="marca">{'Maior Cajueiro do Mundo • Pirangi' if l['id']!='galeria' else 'lojasdocajueiro.com.br'}</span></div>
      <div class="arte"><img id="arte"></div></div></body></html>"""

with sync_playwright() as p:
    nav = p.chromium.launch()
    for l in itens:
        pg = nav.new_page(viewport={'width': 1200, 'height': 630})
        pg.set_content(pagina(l))
        pg.add_script_tag(content=comum)
        pg.evaluate("ic => { document.getElementById('arte').src = Util.ilustracao(ic); }", l.get('icone', 'loja'))
        pg.wait_for_timeout(300)
        saida = os.path.join(RAIZ, 'img/compartilhar', l['id'] + '.jpg')
        pg.screenshot(path=saida, type='jpeg', quality=82)
        print('ok', saida, os.path.getsize(saida) // 1024, 'KB')
        pg.close()
    nav.close()
