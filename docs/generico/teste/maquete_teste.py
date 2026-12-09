"""Maquete: (1) arquivo original sem ?dm; (2) Santa Cruz gerada pelo simulador; (3) região nova (Goiânia, com busca simulada)."""
import json, threading, functools, http.server, socketserver, sys
sys.path.insert(0, "/home/claude/teste")
from playwright.sync_api import sync_playwright
site = "/home/claude/simuladorusinabiogas"
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=site); H.log_message = lambda *a: None
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), H); pt = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
import nova_regiao_ent as NR

def rota(r):
    u = r.request.url
    if u.startswith("http://127.0.0.1") or u.startswith("blob:"): return r.continue_()
    if "leaflet" in u and u.endswith(".js"): return r.fulfill(path="/home/claude/teste/node_modules/leaflet/dist/leaflet.js")
    return r.fulfill(status=404, body="")

def abrir_maquete(pg, q, nome):
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.goto(f"http://127.0.0.1:{pt}/maquete/index.html{q}", wait_until="domcontentloaded", timeout=90000)
    pg.wait_for_timeout(9000)
    pg.screenshot(path=f"maq_{nome}.png")
    info = pg.evaluate("() => ({ titulo: (document.querySelector('#topo .tit small')||{}).textContent, av: (document.querySelector('[data-cam=avenida]')||{}).textContent, cams: typeof CAMS !== 'undefined' ? CAMS.length : null, casas: DM.casas.length, vias: DM.vias.length, relogio: document.querySelector('#relogio').textContent })")
    print(nome, json.dumps(info, ensure_ascii=False), "ERROS:", erros[:5])
    return erros

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = b.new_context(viewport={"width": 1400, "height": 850}); ctx.route("**/*", rota)
    pg = ctx.new_page()
    abrir_maquete(pg, "", "original")
    # Santa Cruz gerada
    pg2 = ctx.new_page(); pg2.goto(f"http://127.0.0.1:{pt}/index.html"); pg2.wait_for_function("window.APP && APP.estado().R", timeout=60000)
    pac = pg2.evaluate("() => { const x = MAQGER.gerar(); localStorage.setItem(MAQGER.CHAVE, JSON.stringify(x)); return x; }")
    json.dump(pac, open("maq_sc.json", "w"), ensure_ascii=False)
    abrir_maquete(ctx.new_page(), "?dm=sim", "santa_cruz")
    # região nova
    rid = pg2.evaluate("(e) => { const p = REGLOCAL.montar(e); REGLOCAL.salvar(p); return p.regiao.id; }", NR.ENT)
    pg2.goto(f"http://127.0.0.1:{pt}/index.html?regiao={rid}"); pg2.wait_for_function("window.APP && APP.estado().R", timeout=60000)
    pac2 = pg2.evaluate("() => { const x = MAQGER.gerar(); localStorage.setItem(MAQGER.CHAVE, JSON.stringify(x)); return x; }")
    json.dump(pac2, open("maq_nova.json", "w"), ensure_ascii=False)
    print("nova: av", len(pac2["dm"]["av"]), "vias", len(pac2["dm"]["vias"]), "agua", len(pac2["dm"]["agua"]), "app", len(pac2["dm"]["app"]), "resid", len(pac2["dm"]["residencial"]), "casas", len(pac2["dm"]["casas"]), "setores", [ (s["nome"], len(s["paradas"])) for s in pac2["dm"]["setores"]])
    vis = pg2.evaluate("() => getComputedStyle(document.querySelector('#lk-maquete')).display")
    print("botão maquete na região nova:", vis)
    abrir_maquete(ctx.new_page(), "?dm=sim", "nova")
    b.close()
srv.shutdown()
