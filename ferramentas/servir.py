#!/usr/bin/env python3
"""
Servidor local que se comporta como o GitHub Pages. Use no lugar de  python3 -m http.server :

  python3 ferramentas/servir.py          # abre em http://127.0.0.1:8000
  python3 ferramentas/servir.py 8080     # outra porta

Diferença para o  python3 -m http.server : ele NÃO completa endereços sem ".html".
Aqui valem as mesmas regras do GitHub Pages:
  /parceiro?p=mm-artesanato   →  parceiro.html          (endereço sem .html)
  /parceiro/mm-artesanato     →  /parceiro/mm-artesanato/  →  parceiro/mm-artesanato/index.html
  endereço inexistente        →  404.html, com status 404
"""
import http.server, os, sys, urllib.parse

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Pages(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=RAIZ, **k)

    def send_head(self):
        url = urllib.parse.urlsplit(self.path)
        caminho = urllib.parse.unquote(url.path)
        fs = os.path.join(RAIZ, caminho.lstrip('/'))
        consulta = ('?' + url.query) if url.query else ''
        if os.path.isdir(fs):
            if os.path.isfile(os.path.join(fs, 'index.html')):
                if not caminho.endswith('/'):                       # como o Pages: 301 para a barra final
                    self.send_response(301); self.send_header('Location', url.path + '/' + consulta)
                    self.send_header('Content-Length', '0'); self.end_headers(); return None
                self.path = url.path + 'index.html' + consulta
                return super().send_head()
            if not caminho.endswith('/') and os.path.isfile(fs + '.html'):   # parceiro/ sem index.html + parceiro.html
                self.path = url.path + '.html' + consulta
                return super().send_head()
            return self._erro404()                                  # o Pages não lista pastas
        if os.path.isfile(fs):
            return super().send_head()
        if not caminho.endswith('/') and os.path.isfile(fs + '.html'):
            self.path = url.path + '.html' + consulta
            return super().send_head()
        return self._erro404()

    def _erro404(self):
        corpo = open(os.path.join(RAIZ, '404.html'), 'rb').read()
        self.send_response(404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(corpo)))
        self.end_headers()
        import io
        return io.BytesIO(corpo)


if __name__ == '__main__':
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f'Servindo {RAIZ} em http://127.0.0.1:{porta}  (Ctrl+C para parar)')
    http.server.ThreadingHTTPServer(('127.0.0.1', porta), Pages).serve_forever()
