#!/usr/bin/env python3
"""
Lista a situação dos contratos de todas as lojas (parceiros/*/loja.json).

  python3 ferramentas/contratos.py              # tudo
  python3 ferramentas/contratos.py --vencendo 30   # só vencidos e os que vencem em até 30 dias
  python3 ferramentas/contratos.py mm-artesanato   # só uma loja

Também confere erros (data fora do formato AAAA-MM-DD, recurso desconhecido).
Sai com código 1 se achar algum erro, então serve de checagem antes de publicar.
Só lê os arquivos; não altera nada.
"""
import argparse, glob, json, os, re, sys
from datetime import date

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def recursos_do_site():
    """Lê a lista de recursos de js/contratos.js (uma única fonte da verdade)."""
    txt = open(os.path.join(RAIZ, 'js', 'contratos.js'), encoding='utf-8').read()
    bloco = txt.split('const RECURSOS = {', 1)[1].split('};', 1)[0]
    return {m.group(1): m.group(2) for m in re.finditer(r"^\s*(\w+):\s*\{\s*rotulo:'([^']+)'", bloco, re.M)}

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('lojas', nargs='*', help='slugs (padrão: todas)')
    ap.add_argument('--vencendo', type=int, metavar='DIAS', help='mostrar só vencidos e os que vencem em até DIAS')
    ap.add_argument('--hoje', metavar='AAAA-MM-DD', help='simular outra data')
    a = ap.parse_args()
    hoje = date.fromisoformat(a.hoje) if a.hoje else date.today()
    RECURSOS = recursos_do_site()
    erros, linhas = [], []

    for caminho in sorted(glob.glob(os.path.join(RAIZ, 'parceiros', '*', 'loja.json'))):
        slug_pasta = os.path.basename(os.path.dirname(caminho))
        if a.lojas and slug_pasta not in a.lojas: continue
        try: loja = json.load(open(caminho, encoding='utf-8'))
        except json.JSONDecodeError as e:
            erros.append(f'{slug_pasta}: JSON inválido ({e})'); continue
        if loja.get('slug') != slug_pasta:
            erros.append(f'{slug_pasta}: "slug" ({loja.get("slug")}) diferente do nome da pasta')
        pagos = loja.get('recursosPagos', list(RECURSOS))
        contratos = loja.get('contratos', {})
        for k in contratos:
            if k not in RECURSOS: erros.append(f'{slug_pasta}: recurso desconhecido em contratos: "{k}"')
        for k in pagos:
            if k not in RECURSOS: erros.append(f'{slug_pasta}: recurso desconhecido em recursosPagos: "{k}"'); continue
            c = contratos.get(k)
            if not c: linhas.append((slug_pasta, k, 'não contratado', '', None)); continue
            try: ate = date.fromisoformat(c['ate'])
            except Exception:
                erros.append(f'{slug_pasta}: contratos.{k}.ate inválido: {c.get("ate")!r} (use AAAA-MM-DD)'); continue
            dias = (ate - hoje).days
            sit = 'VENCIDO' if dias < 0 else ('vence hoje' if dias == 0 else ('vence em breve' if dias <= 7 else 'ativo'))
            linhas.append((slug_pasta, k, sit, ate.strftime('%d/%m/%Y'), dias))

    if a.vencendo is not None:
        linhas = [l for l in linhas if l[4] is not None and l[4] <= a.vencendo]
    ordem = lambda l: (l[4] is None, l[4] if l[4] is not None else 0, l[0], l[1])
    print(f'Hoje: {hoje.strftime("%d/%m/%Y")}\n')
    print(f'{"LOJA":<24}{"RECURSO":<20}{"SITUAÇÃO":<16}{"ATÉ":<12}DIAS')
    for slug, k, sit, ate, dias in sorted(linhas, key=ordem):
        print(f'{slug:<24}{k:<20}{sit:<16}{ate:<12}{"" if dias is None else dias}')
    if erros:
        print('\nERROS:'); [print(' -', e) for e in erros]
        sys.exit(1)

if __name__ == '__main__': main()
