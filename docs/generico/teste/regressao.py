"""Regressão do simulador: abre a página num Chrome sem tela e salva o resultado do cálculo,
o texto de cada aba e os blocos do relatório e da memória de cálculo.
uso: python3 regressao.py <pasta_do_site> <saida.json> [query]"""
import json, sys, threading, functools, http.server, socketserver, re
from playwright.sync_api import sync_playwright

site, saida = sys.argv[1], sys.argv[2]
query = sys.argv[3] if len(sys.argv) > 3 else ""
import os
LEAFLET = os.environ.get("LEAFLET_JS", "node_modules/leaflet/dist/leaflet.js")   # npm i leaflet@1.9.4 (a página usa o CDN; aqui é servido localmente)

Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=site)
Handler.log_message = lambda *a: None
srv = socketserver.TCPServer(("127.0.0.1", 0), Handler)
porta = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

ABAS = ["implantacao", "geradores", "mcda", "processo", "agua", "energia", "carbono", "economia", "memoria", "comparar", "docs"]
erros = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 1500, "height": 950})
    pg.on("pageerror", lambda e: erros.append(str(e)))

    def rota(r):
        u = r.request.url
        if u.startswith("http://127.0.0.1"):
            return r.continue_()
        if "leaflet" in u and u.endswith(".js"):
            return r.fulfill(path=LEAFLET, content_type="application/javascript")
        return r.fulfill(status=404, body="")
    pg.route("**/*", rota)
    pg.add_init_script("Date.now = (function(n){ return function(){ return 1796000000000; }; })(Date.now);")
    pg.goto(f"http://127.0.0.1:{porta}/index.html{query}")
    pg.wait_for_function("window.APP && window.APP.estado && window.APP.estado().R", timeout=60000)
    pg.wait_for_timeout(1500)
    out = pg.evaluate("""async (abas) => {
      const st = APP.estado();
      const txt = {};
      for (const a of abas) { APP.abrirAba(a); await new Promise(r => setTimeout(r, 400));
        txt[a] = (document.querySelector('main') || document.body).innerText.replace(/\\d{1,2}\\/\\d{1,2}\\/\\d{4},? \\d{1,2}:\\d{2}(:\\d{2})?/g, '<data>'); }
      const rv = await fetch(window.REGIAO ? REGIAO.arquivo('rotas_viarias.json') : 'rotas_viarias.json').then(r => r.json());
      const X = DOCCONT.contexto(st.S, st.R, st.REF, { data: '2026-12-01', alunos: ['A'], profs: ['P'] });
      let rel = null, mem = null, erro = null;
      try { rel = DOCCONT.relatorio(X, rv); mem = DOCCONT.memoria(X); } catch (e) { erro = String(e); }
      const kpi = Array.from(document.querySelectorAll('header, .kpis, #kpis')).map(e => e.innerText);
      return { R: JSON.parse(JSON.stringify(st.R)), S: JSON.parse(JSON.stringify(st.S)), txt, kpi,
               rel: JSON.parse(JSON.stringify(rel)), mem: JSON.parse(JSON.stringify(mem)), erro,
               titulo: document.title };
    }""", ABAS)
    out["erros_pagina"] = erros
    pg.screenshot(path=saida.replace(".json", ".png"))
    b.close()
srv.shutdown()
json.dump(out, open(saida, "w"), ensure_ascii=False, indent=1, sort_keys=True)
print("ok", saida, "erros:", erros[:3], "doc:", out["erro"])
