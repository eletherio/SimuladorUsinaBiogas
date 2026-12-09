"""Cria uma região de teste pelo REGLOCAL.montar (Goiânia, fuso 22S), abre e percorre as abas."""
import json, sys, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
site = "/home/claude/simuladorusinabiogas"
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=site); H.log_message = lambda *a: None
srv = socketserver.TCPServer(("127.0.0.1", 0), H); pt = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
ENT = {
  "nome": "Teste Goiânia Norte", "municipio": "Goiânia", "uf": "GO",
  "terreno": [[-16.6200, -49.3000], [-16.6200, -49.2970], [-16.6225, -49.2970], [-16.6225, -49.3000]],
  "via": [[-16.6195, -49.3020], [-16.6196, -49.2990], [-16.6197, -49.2950]],
  "usina": {"lat": -16.6214, "lon": -49.2988, "w": 160, "h": 120}, "eletro": {"lat": -16.6203, "lon": -49.2992, "w": 30, "h": 40},
  "rede": None, "rio": {"linha": [[-16.6240, -49.3030], [-16.6238, -49.2990], [-16.6245, -49.2950]], "nome": "Córrego Teste", "q95": 0.8, "q710": 0.5},
  "geradores": [
    {"nome": "Escola A", "tipo": "escola", "qtd": 800, "lat": -16.630, "lon": -49.290},
    {"nome": "Creche B", "tipo": "creche", "qtd": 150, "lat": -16.610, "lon": -49.310},
    {"nome": "Hospital C", "tipo": "saude", "qtd": 120, "lat": -16.640, "lon": -49.270},
    {"nome": "Refeitório D", "tipo": "refeitorio", "qtd": 2000, "lat": -16.600, "lon": -49.320},
    {"nome": "Mercado E", "tipo": "comercio", "qtd": 200, "lat": -16.650, "lon": -49.280}],
  "q_proj": "", "locais": {"chuva_mm_ano": 1550, "fv_kwh_kwp_d": 5.2}, "alterados": {"chuva_mm_ano": True, "fv_kwh_kwp_d": True}}
ABAS = ["implantacao", "geradores", "mcda", "processo", "agua", "energia", "carbono", "economia", "memoria", "comparar", "docs"]
erros = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"]); pg = b.new_page(viewport={"width": 1500, "height": 950})
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and erros.append("console: " + m.text[:200]))
    pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1") or r.request.url.startswith("blob:") else
             (r.fulfill(path="node_modules/leaflet/dist/leaflet.js") if "leaflet" in r.request.url and r.request.url.endswith(".js") else r.fulfill(status=404, body="")))
    pg.goto(f"http://127.0.0.1:{pt}/index.html"); pg.wait_for_function("window.APP && APP.estado().R", timeout=60000)
    rid = pg.evaluate("(e) => { const p = REGLOCAL.montar(e); delete p._ll; REGLOCAL.salvar(p); return [p.regiao.id, JSON.stringify(p).length]; }", ENT)
    print("pacote", rid)
    erros.clear()
    pg.goto(f"http://127.0.0.1:{pt}/index.html?regiao={rid[0]}")
    pg.wait_for_function("window.APP && APP.estado().R", timeout=60000); pg.wait_for_timeout(1500)
    out = {}
    for a in ABAS:
        pg.evaluate("a => APP.abrirAba(a)", a); pg.wait_for_timeout(500)
        out[a] = pg.evaluate("() => document.querySelector('main').innerText")
        pg.screenshot(path=f"nr_{a}.png")
    st = pg.evaluate("""() => { const s = APP.estado(), R = s.R; return { q: R.q, total: R.total_t_d, atend: R.atendidos_t_d, checks: R.checks.map(c => c.niv + ': ' + c.t),
       ind: R.ind, kpis: document.querySelector('#kpis').innerText, sub: document.querySelector('.marca').innerText, utm: REGIAO.utm, gs: R.gs.length,
       agua: R.agua && { fonte: s.S.agua.fonte, man: s.S.agua.manancial }, tour: !!document.querySelector('#bt-tour') && getComputedStyle(document.querySelector('#bt-tour')).display }; }""")
    print(json.dumps(st, ensure_ascii=False, indent=1)[:4000])
    json.dump(out, open("nr_txt.json", "w"), ensure_ascii=False, indent=1)
    b.close()
srv.shutdown()
print("ERROS:", erros[:10])
