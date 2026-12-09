import json, threading, functools, http.server, socketserver, sys
sys.path.insert(0, "/home/claude/teste")
from playwright.sync_api import sync_playwright
site = "/home/claude/simuladorusinabiogas"
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=site); H.log_message = lambda *a: None
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), H); pt = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
pac = json.load(open(sys.argv[1]))
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = b.new_context(viewport={"width": 1200, "height": 750}); ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1") else r.fulfill(status=404, body=""))
    pg = ctx.new_page(); erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.goto(f"http://127.0.0.1:{pt}/maquete/index.html", wait_until="domcontentloaded", timeout=90000)
    pg.evaluate("(x) => localStorage.setItem('biogas_maquete_dm_v1', JSON.stringify(x))", pac)
    pg.goto(f"http://127.0.0.1:{pt}/maquete/index.html?dm=sim", wait_until="domcontentloaded", timeout=90000)
    pg.wait_for_timeout(6000)
    pg.click("text=900×"); 
    for k in range(6):
        pg.wait_for_timeout(10000)
        print(pg.evaluate("() => document.querySelector('#relogio').textContent + ' ' + document.querySelector('#dia').textContent"), erros[:3])
    pg.screenshot(path=sys.argv[1].replace('.json','_longo.png'))
    b.close()
srv.shutdown()
