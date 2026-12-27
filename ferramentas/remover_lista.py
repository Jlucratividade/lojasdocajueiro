#!/usr/bin/env python3
"""
Apaga de parceiro/ as páginas das lojas informadas, separadas por vírgula.

  python3 ferramentas/remover_lista.py "minha-loja, loja-de-moveis"            # só mostra
  python3 ferramentas/remover_lista.py "minha-loja, loja-de-moveis" --apagar   # apaga e atualiza o sitemap-gratuitas.xml

Lojas com parceiros/<loja>/loja.json nunca são apagadas. Não altera o Supabase.
"""
import argparse, os, shutil, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from criar_paginas_novas import RAIZ, SLUG_OK, atualizar_sitemap


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('lista', help='slugs separados por vírgula')
    ap.add_argument('--apagar', action='store_true', help='sem isto, só mostra')
    a = ap.parse_args()
    slugs = list(dict.fromkeys(s.strip().lower() for s in a.lista.split(',') if s.strip()))
    if not slugs: sys.exit('ERRO: informe ao menos um slug.')

    total = 0
    for slug in slugs:
        if not SLUG_OK.match(slug):
            print(f'  ignorada  {slug!r}: não é um slug (use só letras minúsculas, números e hífen)'); continue
        if os.path.exists(os.path.join(RAIZ, 'parceiros', slug)):
            print(f'  protegida  {slug}: tem loja.json'); continue
        pasta = os.path.join(RAIZ, 'parceiro', slug)
        antiga = pasta + '.html'
        if not os.path.isdir(pasta) and not os.path.isfile(antiga):
            print(f'  não achei  {slug}'); continue
        total += 1
        print(f'  {"apagando" if a.apagar else "apagaria"}  parceiro/{slug}')
        if a.apagar:
            if os.path.isdir(pasta): shutil.rmtree(pasta)
            if os.path.isfile(antiga): os.remove(antiga)
    if a.apagar: atualizar_sitemap()
    print(f'{len(slugs)} informada(s), {total} {"apagada(s)" if a.apagar else "a apagar"}.')


if __name__ == '__main__':
    main()
