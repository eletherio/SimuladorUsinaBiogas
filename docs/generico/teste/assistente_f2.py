"""Fase 2: percorre o assistente com a busca automática, respondendo às APIs com dados simulados
no formato documentado (Overpass JSON, Open-Meteo elevation e archive)."""
import json, re, math, threading, functools, http.server, socketserver, sys
from urllib.parse import unquote_plus, urlparse, parse_qs
from playwright.sync_api import sync_playwright
site = "/home/claude/simuladorusinabiogas"
FALHAR = sys.argv[1:] and sys.argv[1] == "falha"
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=site); H.log_message = lambda *a: None
srv = socketserver.TCPServer(("127.0.0.1", 0), H); pt = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
chamadas = []

def bbox(q):
    m = re.search(r"\((-?\d+\.\d+),(-?\d+\.\d+),(-?\d+\.\d+),(-?\d+\.\d+)\)", q)
    return [float(x) for x in m.groups()]

def overpass(q):
    s, w, n, e = bbox(q); la, lo = (s + n) / 2, (w + e) / 2
    els = []
    if "highway" in q:
        els.append({"type": "way", "id": 1, "tags": {"highway": "secondary", "name": "Avenida Simulada"},
                    "geometry": [{"lat": la + 0.0011, "lon": lo - 0.01}, {"lat": la + 0.0012, "lon": lo}, {"lat": la + 0.0013, "lon": lo + 0.01}]})
        els.append({"type": "way", "id": 2, "tags": {"highway": "service"},
                    "geometry": [{"lat": la - 0.004, "lon": lo - 0.004}, {"lat": la - 0.004, "lon": lo + 0.004}]})
        els.append({"type": "way", "id": 3, "tags": {"waterway": "river", "name": "Rio Simulado", "width": "12"},
                    "geometry": [{"lat": la - 0.0030, "lon": lo - 0.01}, {"lat": la - 0.0028, "lon": lo}, {"lat": la - 0.0032, "lon": lo + 0.01}]})
        els.append({"type": "way", "id": 4, "tags": {"power": "line", "voltage": "13800"},
                    "geometry": [{"lat": la + 0.0020, "lon": lo - 0.01}, {"lat": la + 0.0020, "lon": lo + 0.01}]})
        els.append({"type": "way", "id": 5, "tags": {"landuse": "residential"},
                    "geometry": [{"lat": la + 0.0030, "lon": lo - 0.003}, {"lat": la + 0.0030, "lon": lo + 0.003}, {"lat": la + 0.0045, "lon": lo + 0.003}, {"lat": la + 0.0045, "lon": lo - 0.003}, {"lat": la + 0.0030, "lon": lo - 0.003}]})
        for k in range(30):
            a, b = la + 0.0016 + (k % 3) * 0.0002, lo - 0.002 + (k // 3) * 0.0004
            els.append({"type": "way", "id": 100 + k, "tags": {"building": "house" if k % 5 else "industrial"},
                        "geometry": [{"lat": a, "lon": b}, {"lat": a, "lon": b + 0.0001}, {"lat": a + 0.0001, "lon": b + 0.0001}, {"lat": a + 0.0001, "lon": b}, {"lat": a, "lon": b}]})
    else:
        tipos = [("amenity", "school", "EM Simulada"), ("amenity", "kindergarten", "Creche Simulada"), ("amenity", "hospital", "Hospital Simulado"),
                 ("shop", "supermarket", "Mercado Simulado"), ("amenity", "clinic", None), ("shop", "greengrocer", "Hortifruti")]
        for k in range(24):
            ch, v, nome = tipos[k % len(tipos)]
            tags = {ch: v}
            if nome: tags["name"] = f"{nome} {k}"
            if v == "hospital": tags["beds"] = "120"
            el = {"type": "node", "id": 1000 + k, "lat": la + 0.01 * math.cos(k), "lon": lo + 0.012 * math.sin(k), "tags": tags}
            if k % 4 == 0:
                el = {"type": "way", "id": 2000 + k, "center": {"lat": el["lat"], "lon": el["lon"]}, "tags": tags}
            els.append(el)
        els.append(dict(els[0]))  # duplicado: deve ser ignorado
    return {"version": 0.6, "generator": "Overpass API (simulado)", "elements": els}

def rota(r):
    u = r.request.url
    if u.startswith("http://127.0.0.1") or u.startswith("blob:"): return r.continue_()
    if "leaflet" in u and u.endswith(".js"): return r.fulfill(path="node_modules/leaflet/dist/leaflet.js")
    if "overpass" in u:
        chamadas.append("overpass")
        if FALHAR: return r.fulfill(status=504, body="timeout")
        q = unquote_plus((r.request.post_data or "").split("data=", 1)[1])
        return r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(overpass(q)))
    if "open-meteo.com/v1/elevation" in u:
        chamadas.append("elevation")
        qs = parse_qs(urlparse(u).query); lats = qs["latitude"][0].split(",")
        z = [round(750 + 0.6 * i + (i % 10) * 0.4, 1) for i in range(len(lats))]
        return r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps({"elevation": z}))
    if "archive-api.open-meteo.com" in u:
        chamadas.append("archive")
        n = 3653
        return r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"},
                         body=json.dumps({"daily_units": {"precipitation_sum": "mm", "shortwave_radiation_sum": "MJ/m²"},
                                          "daily": {"time": ["d"] * n, "precipitation_sum": [4.2] * n, "shortwave_radiation_sum": [20.0] * n}}))
    return r.fulfill(status=404, body="")

erros = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"]); pg = b.new_page(viewport={"width": 1400, "height": 900})
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("dialog", lambda d: (erros.append("alert: " + d.message), d.accept()))
    pg.route("**/*", rota)
    pg.goto(f"http://127.0.0.1:{pt}/index.html"); pg.wait_for_function("window.APP && APP.estado().R", timeout=60000)
    pg.select_option("#sel-regiao", "__nova"); pg.wait_for_selector("#na")
    pg.fill("#na-nome", "Polo Simulado"); pg.fill("#na-mun", "Anápolis"); pg.select_option("#na-uf", "GO")
    seg = lambda: pg.click("#na-segue")
    mp = pg.locator("#na-map").bounding_box(); cx, cy = mp["x"] + mp["width"] / 2, mp["y"] + mp["height"] / 2
    clique = lambda dx, dy: (pg.mouse.click(cx + dx, cy + dy), pg.wait_for_timeout(120))
    seg()
    for _ in range(3): pg.click("#na .leaflet-control-zoom-in"); pg.wait_for_timeout(350)
    for dx, dy in [(-150, -100), (150, -100), (150, 100), (-150, 100)]: clique(dx, dy)
    seg()   # entra na busca (começa sozinha)
    pg.wait_for_function("() => !document.querySelector('#na-busque') || !document.querySelector('#na-busque').disabled", timeout=60000)
    pg.wait_for_timeout(500)
    pg.screenshot(path="f2_busca.png")
    print(pg.evaluate("() => document.querySelector('#na-corpo').innerText"))
    seg(); pg.wait_for_timeout(300); pg.screenshot(path="f2_via.png")
    print("VIA:", pg.evaluate("() => document.querySelector('#na-corpo p').innerText"))
    seg(); pg.wait_for_timeout(300); pg.screenshot(path="f2_lotes.png")
    seg(); pg.wait_for_timeout(300); pg.screenshot(path="f2_infra.png")
    print("INFRA:", pg.evaluate("() => document.querySelector('#na-corpo').innerText.slice(0, 500)"))
    pg.fill("#na-q95", "2.5")
    seg(); pg.wait_for_timeout(300); pg.screenshot(path="f2_ger.png")
    print("GER:", pg.evaluate("() => document.querySelector('#na-corpo table').innerText"))
    pg.select_option("#na-tipo", "refeitorio"); clique(-300, 250)
    seg(); pg.wait_for_timeout(300); pg.screenshot(path="f2_locais.png")
    seg(); pg.wait_for_timeout(300); pg.screenshot(path="f2_rev.png")
    print("REV:", pg.evaluate("() => document.querySelector('#na-corpo table').innerText"))
    seg()
    pg.wait_for_function("window.APP && APP.estado().R && REGIAO.id.indexOf('local-') === 0", timeout=60000); pg.wait_for_timeout(1500)
    pg.screenshot(path="f2_app.png")
    res = pg.evaluate("""() => { const s = APP.estado(), R = s.R; return { id: REGIAO.id, fontes: REGIAO.fontes, atrib: REGIAO.atribuicao, gs: R.gs.length,
      chuva: s.S.agua.chuva_mm_ano, fv: s.S.p.fv_kwh_kwp_d, cota: s.S.solo.cota_mde, resid: DADOS.residencial.length, app: DADOS.gj.app_drenagem.features.length,
      vias: DADOS.vias.length, rede: DADOS.rede_eletrica_linhas.length, eixo: DADOS.eixo_canal.length, checks: R.checks.filter(c => c.niv !== 'ok').map(c => c.niv + ': ' + c.t),
      ind_resid: R.ind.resid_usina && R.ind.resid_usina.d }; }""")
    print(json.dumps(res, ensure_ascii=False, indent=1))
    for a in ["mcda", "agua"]:
        pg.evaluate("a => APP.abrirAba(a)", a); pg.wait_for_timeout(600); pg.screenshot(path=f"f2_{a}.png")
    b.close()
srv.shutdown()
print("CHAMADAS", chamadas)
print("ERROS", erros)
