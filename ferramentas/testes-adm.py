#!/usr/bin/env python3
"""Testa adm/index.html no Chromium com o GAS SIMULADO (nenhuma chamada real).
Uso, na raiz do projeto: python3 ferramentas/testes-adm.py   (requer: pip install playwright && playwright install chromium)"""
import json, subprocess, time, os, sys
from playwright.sync_api import sync_playwright

PORTA = 8766; BASE = f"http://localhost:{PORTA}/adm/"; GAS = "https://gas.test/exec"
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORTA)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = 0; falhas = []
def t(nome, cond, extra=""):
    global ok
    if cond: ok += 1; print("  ok  ", nome)
    else: falhas.append(nome); print("  FALHOU", nome, extra)

RECURSOS = [
 dict(id="info", nome="Horário e mapa", secao="presenca", gratuito=True, descricao="d", preco=0, dias=30, requer=[], validade=None, ativo=True),
 dict(id="catalogo", nome="Catálogo completo", secao="produtos", gratuito=False, descricao="d", preco=19, dias=30, requer=[], validade=None, ativo=False),
 dict(id="carrinho", nome="Carrinho de compras", secao="produtos", gratuito=False, descricao="d", preco=19, dias=30, requer=["catalogo"], validade=None, ativo=False),
 dict(id="radio", nome="WebRádio", secao="comunicacao", gratuito=False, descricao="d", preco=15, dias=30, requer=[], validade="2026-12-05", ativo=True),
]
STATUS = dict(ok=True, loja=dict(id="mm-artesanato", nome="MM Artesanato"), hoje="2026-12-02",
  secoes=[dict(id="presenca", nome="Presença"), dict(id="produtos", nome="Produtos e vendas"), dict(id="comunicacao", nome="Comunicação")],
  recursos=RECURSOS, periodos=[dict(meses=1, desconto=0), dict(meses=3, desconto=0.05)], pedidoAberto=None)

def novo_servidor():
    e = dict(polls=0, corpos=[], negar=False, aberto=None)
    def gas(route):
        if route.request.method == "OPTIONS": return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*"})
        c = json.loads(route.request.post_data); e["corpos"].append(c)
        h = {"access-control-allow-origin": "*", "content-type": "application/json"}
        if e["negar"]: return route.fulfill(headers=h, body=json.dumps(dict(ok=False, erro="Acesso negado. Abra o link que você recebeu pelo WhatsApp.")))
        if c["acao"] == "status":
            s = dict(STATUS); s["pedidoAberto"] = e["aberto"]; return route.fulfill(headers=h, body=json.dumps(s))
        ped = dict(id="P1", status="pendente", valor=108.3, meses=3, recursos=c.get("recursos", ["catalogo", "carrinho"]), modo="mercadopago",
                   copiaCola="PIX-COPIA-COLA-123", qr="iVBORw0KGgo=", expiraEm="2099-01-01T00:00:00Z")
        if c["acao"] == "comprar": e["aberto"] = dict(id="P1", status="pendente"); return route.fulfill(headers=h, body=json.dumps(dict(ok=True, pedido=ped)))
        if c["acao"] == "pedido":
            e["polls"] += 1; ped["status"] = "publicado" if e["polls"] >= 2 else "pendente"
            if ped["status"] == "publicado": e["aberto"] = None
            return route.fulfill(headers=h, body=json.dumps(dict(ok=True, pedido=ped)))
    return e, gas

def config(gas_url):
    return lambda r: r.fulfill(content_type="application/json", body=json.dumps(dict(gasUrl=gas_url, atualizacaoSegundos=1)))

with sync_playwright() as p:
    b = p.chromium.launch()
    try:
        # 1) GAS não configurado
        pg = b.new_context().new_page(); pg.route("**/dados/config.json", config("")); pg.goto(BASE); pg.wait_for_timeout(800)
        t("sem gasUrl: mostra 'Em breve'", "Em breve" in pg.inner_text("#tela"))
        # 2) sem chave
        ctx = b.new_context(); pg = ctx.new_page(); pg.route("**/dados/config.json", config(GAS)); pg.route(GAS, novo_servidor()[1]); pg.goto(BASE); pg.wait_for_timeout(800)
        t("sem chave: pede o link do WhatsApp", "Link necessário" in pg.inner_text("#tela"))
        # 3) com chave
        e, gas = novo_servidor(); ctx = b.new_context(); pg = ctx.new_page(); pg.route("**/dados/config.json", config(GAS)); pg.route(GAS, gas)
        pg.goto(BASE + "#k=" + "a" * 40); pg.wait_for_timeout(1500)
        t("título é o nome da loja", pg.inner_text("#titulo") == "MM Artesanato")
        t("chave guardada e removida da barra de endereço", "#k=" not in pg.url and pg.evaluate("localStorage.getItem('adm_k')") == "a" * 40)
        t("chave enviada ao GAS", e["corpos"][0]["k"] == "a" * 40 and e["corpos"][0]["acao"] == "status")
        t("botão 'ver minha loja agora' aponta para ?agora=1", pg.get_attribute("#ver-loja", "href").endswith("/mm-artesanato/?agora=1"))
        t("recurso ativo mostra 'vence em 3 dias'", "vence em 3 dias" in pg.inner_text("#tela"))
        t("gratuitos sem checkbox; pagos com checkbox", pg.locator("input[data-id]").count() == 3)
        t("Gerar Pix desabilitado sem seleção", pg.is_disabled("#gerar"))
        # 4) dependência e total
        pg.check('input[data-id="carrinho"]'); pg.wait_for_timeout(200)
        t("marcar carrinho marca o catálogo junto", pg.is_checked('input[data-id="catalogo"]') and pg.is_checked('input[data-id="carrinho"]'))
        t("total 1 mês = R$ 38,00", "38,00" in pg.inner_text("#total"))
        pg.click('button[data-m="3"]'); pg.wait_for_timeout(200)
        t("total 3 meses com 5% off = R$ 108,30", "108,30" in pg.inner_text("#total"))
        pg.uncheck('input[data-id="catalogo"]'); pg.wait_for_timeout(200)
        t("desmarcar catálogo desmarca o carrinho", not pg.is_checked('input[data-id="carrinho"]'))
        pg.check('input[data-id="carrinho"]'); pg.wait_for_timeout(200)
        # 5) gerar Pix e acompanhar até publicar
        pg.click("#gerar"); pg.wait_for_timeout(800)
        comp = [c for c in e["corpos"] if c["acao"] == "comprar"][0]
        t("pedido enviado com recursos e meses (sem valor)", sorted(comp["recursos"]) == ["carrinho", "catalogo"] and comp["meses"] == 3 and "valor" not in comp)
        t("tela do Pix: QR, copia e cola e valor", pg.locator('img[alt="QR Code do Pix"]').count() == 1 and pg.input_value("#cola") == "PIX-COPIA-COLA-123" and "108,30" in pg.inner_text("#tela"))
        pg.wait_for_timeout(11500)
        t("após confirmação: 'Pagamento confirmado!' e botão ver minha loja", "Pagamento confirmado" in pg.inner_text("#tela") and pg.locator('a[href$="/mm-artesanato/?agora=1"]').count() >= 1)
        # 6) retomar pedido em andamento após recarregar
        e2, gas2 = novo_servidor(); e2["aberto"] = dict(id="P1", status="pendente")
        ctx2 = b.new_context(); pg2 = ctx2.new_page(); pg2.route("**/dados/config.json", config(GAS)); pg2.route(GAS, gas2)
        pg2.goto(BASE + "#k=" + "b" * 40); pg2.wait_for_timeout(1200)
        t("pedido em aberto aparece com botão Continuar", pg2.locator("#retomar").count() == 1)
        pg2.click("#retomar"); pg2.wait_for_timeout(600)
        t("Continuar abre a tela do Pix", pg2.input_value("#cola") == "PIX-COPIA-COLA-123")
        # 7) acesso negado
        e3, gas3 = novo_servidor(); e3["negar"] = True
        ctx3 = b.new_context(); pg3 = ctx3.new_page(); pg3.route("**/dados/config.json", config(GAS)); pg3.route(GAS, gas3)
        pg3.goto(BASE + "#k=" + "c" * 40); pg3.wait_for_timeout(1000)
        t("chave inválida: 'Acesso negado' e chave apagada", "Acesso negado" in pg3.inner_text("#tela") and pg3.evaluate("localStorage.getItem('adm_k')") is None)
        # 8) HTML escapado
        e4, gas4 = novo_servidor()
        def xss(route):
            r = gas4(route)
        ctx4 = b.new_context(); pg4 = ctx4.new_page(); pg4.route("**/dados/config.json", config(GAS))
        def gas_xss(route):
            if route.request.method == "OPTIONS": return gas4(route)
            s = json.loads(json.dumps(STATUS)); s["loja"]["nome"] = '<img src=x onerror="window.__x=1">'; s["recursos"][1]["nome"] = '<b onmouseover="window.__x=1">x</b>'
            route.fulfill(headers={"access-control-allow-origin": "*", "content-type": "application/json"}, body=json.dumps(s))
        pg4.route(GAS, gas_xss); pg4.goto(BASE + "#k=" + "d" * 40); pg4.wait_for_timeout(1200)
        t("nome da loja e recursos são escapados (sem injeção de HTML)", pg4.evaluate("window.__x") is None and pg4.locator("#tela b").count() == 0)
    finally:
        b.close(); srv.terminate()
print(f"\n{ok} verificações passaram" + (f", {len(falhas)} FALHARAM: {falhas}" if falhas else ""))
sys.exit(1 if falhas else 0)
