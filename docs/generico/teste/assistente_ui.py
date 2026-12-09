"""Percorre o assistente Nova região clicando na interface, como um visitante."""
import threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
site = "/home/claude/simuladorusinabiogas"
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=site); H.log_message = lambda *a: None
srv = socketserver.TCPServer(("127.0.0.1", 0), H); pt = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
erros = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"]); pg = b.new_page(viewport={"width": 1400, "height": 900})
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("dialog", lambda d: (erros.append("alert: " + d.message), d.accept()))
    pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1") or r.request.url.startswith("blob:") else
             (r.fulfill(path="node_modules/leaflet/dist/leaflet.js") if "leaflet" in r.request.url and r.request.url.endswith(".js") else r.fulfill(status=404, body="")))
    pg.goto(f"http://127.0.0.1:{pt}/index.html"); pg.wait_for_function("window.APP && APP.estado().R", timeout=60000)
    pg.select_option("#sel-regiao", "__nova"); pg.wait_for_selector("#na")
    pg.evaluate("() => { const m = document.querySelector('#na-map')._leaflet_id; }")
    pg.fill("#na-nome", "Polo Teste"); pg.fill("#na-mun", "Campinas"); pg.select_option("#na-uf", "SP")
    pg.screenshot(path="ui0.png")
    seg = lambda: pg.click("#na-segue")
    mp = pg.locator("#na-map").bounding_box(); cx, cy = mp["x"] + mp["width"] / 2, mp["y"] + mp["height"] / 2
    clique = lambda dx, dy: (pg.mouse.click(cx + dx, cy + dy), pg.wait_for_timeout(120))
    seg()
    # zoom no mapa para ~ escala de terreno
    for _ in range(3): pg.click("#na .leaflet-control-zoom-in"); pg.wait_for_timeout(350)
    for dx, dy in [(-150, -100), (150, -100), (150, 100), (-150, 100)]: clique(dx, dy)
    pg.screenshot(path="ui1.png"); seg()
    for dx, dy in [(-250, -140), (0, -135), (250, -130)]: clique(dx, dy)
    pg.screenshot(path="ui2.png"); seg()
    clique(0, 30); clique(-60, -80)
    pg.screenshot(path="ui3.png"); seg()
    clique(200, -140); pg.click("#na-mrio"); clique(-250, 160); clique(0, 170); clique(250, 150)
    pg.fill("#na-rion", "Ribeirão Teste"); pg.fill("#na-q95", "1.2")
    pg.screenshot(path="ui4.png"); seg()
    pg.select_option("#na-tipo", "escola"); clique(-300, -250); pg.select_option("#na-tipo", "saude"); clique(320, 260); pg.select_option("#na-tipo", "comercio"); clique(-320, 280)
    pg.screenshot(path="ui5.png"); seg()
    pg.fill("[data-loc='chuva_mm_ano']", "1380"); pg.locator("[data-loc='chuva_mm_ano']").dispatch_event("change")
    pg.screenshot(path="ui6.png"); seg()
    pg.screenshot(path="ui7.png")
    seg()
    pg.wait_for_function("window.APP && APP.estado().R && REGIAO.id.indexOf('local-') === 0", timeout=60000); pg.wait_for_timeout(1500)
    pg.screenshot(path="ui8.png")
    print(pg.evaluate("() => [REGIAO.id, REGIAO.utm.rotulo, APP.estado().R.gs.length, document.querySelector('#kpis').innerText.slice(0, 200)]"))
    b.close()
srv.shutdown()
print("ERROS", erros)
