/* =====================================================================
   Regiões do simulador: regiões salvas no navegador, seletor de região e
   assistente "Nova região" (Fase 1 da versão genérica).

   - REGLOCAL: guarda pacotes de região criados pelo visitante (localStorage).
   - REGLOCAL.montar(entrada): monta o pacote (regiao.json + dados.json) a partir
     do que o visitante desenhou e digitou. Mesmo formato dos pacotes em regioes/<id>/.
   - REGLOCAL.assistente(): abre o assistente em tela cheia.
   - REGLOCAL.seletor(): preenche o seletor de região do topo.

   Dados que o assistente ainda não busca sozinho (Fase 2/3): restrições
   ambientais do multicritério, áreas residenciais, rede viária completa.
   Por isso o multicritério de uma região nova é neutro (sem restrição conhecida)
   e a origem de cada valor fica registrada em regiao.fontes.
   ===================================================================== */
(function (root) {
  "use strict";
  var CHAVE = "biogas_regioes_locais_v1";

  // ------------------------------------------------------------------ armazenamento
  function todas() { try { return JSON.parse(localStorage.getItem(CHAVE) || "{}") || {}; } catch (e) { return {}; } }
  function gravar(t) { localStorage.setItem(CHAVE, JSON.stringify(t)); }
  function obter(id) { return todas()[id] || null; }
  function salvar(pacote) {
    var t = todas(); t[pacote.regiao.id] = pacote;
    try { gravar(t); return true; } catch (e) { return false; }
  }
  function apagar(id) { var t = todas(); delete t[id]; try { gravar(t); } catch (e) { } }
  function listar() {
    var t = todas();
    return Object.keys(t).map(function (k) { var r = t[k].regiao; return { id: r.id, nome: r.nome, uf: r.uf, criado: r.criado_em || "" }; })
      .sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt-BR"); });
  }

  // ------------------------------------------------------------------ valores-padrão
  /* processo e geradores: parâmetros técnicos gerais (os mesmos do estudo de caso; não dependem do local) */
  var PROCESSO = { "umidade": 0.76, "sv_st": 0.88, "impurezas": 0.05, "C": 48.0, "H": 6.4, "O": 37.6, "N": 2.6, "S": 0.4, "cinza": 5.0,
    "frac_degradavel": 0.8, "bmp_lit": [460.0, 530.0], "efic_digestor": 0.8, "ch4_biogas": 0.6, "h2s_ppm": 1300.0, "st_alimentacao": 0.1,
    "tdh_d": 30.0, "cov_max": 3.0, "folga_volume": 1.15, "T_digestao": 37.0, "T_entrada": 25.0, "recuperacao_ch4": 0.985,
    "pureza_biometano": 0.97, "kwh_upgrading_por_nm3_biogas": 0.25, "pci_ch4_kwh": 9.95, "efic_eletrica": 0.38, "efic_termica": 0.45,
    "disponibilidade": 0.92, "kwh_planta_por_t": 35.0, "perdas_bess": 0.08, "frac_via_bess": 0.5, "kwh_por_recarga": 35.0,
    "kwh_por_km": 0.17, "reducao_sv": 0.7, "st_torta": 0.25, "recuperacao_st_torta": 0.7, "cod": 0.15, "codf": 0.5, "fcm": 1.0,
    "F": 0.5, "captura_aterro": 0.5, "gwp_ch4": 28.0, "dens_ch4": 0.716, "fe_gasolina_kg_co2_km": 0.13, "fe_grid_sin": 0.0385, "dias_ano": 365 };
  var GERADORES = { "ESCOLA": { "creche": { "alunos": 130, "kg_aluno": 0.09 }, "ciep": { "alunos": 900, "kg_aluno": 0.08 },
    "escola": { "alunos": 550, "kg_aluno": 0.05 }, "tecnica": { "alunos": 700, "kg_aluno": 0.05 } },
    "DIAS_LETIVOS": 200, "KG_LEITO": 1.0, "LEITOS": {}, "KG_REFEICAO": 0.12, "DIAS_IND": 330, "REFEICOES": {},
    "KG_COMERCIO": { "supermarket": 40.0, "greengrocer": 25.0, "wholesale": 150.0, "marketplace": 120.0 }, "DIAS_COM": 360, "ADESAO_COMERCIO": 0.5 };
  var PESOS = { "A1_mangue": 5, "A2_campo_salino": 5, "A3_app_nascente": 5, "A4_app_cursos_dagua": 10, "A5_uso_cobertura": 10, "A6_elevacao": 15,
    "P1_receptores": 0, "P2_acesso_viario": 20, "P3_rede_eletrica": 10, "P5_logistica": 20 };
  var NOMES_CRIT = { "A1_mangue": "A1 Mangue (sem dados: neutro)", "A2_campo_salino": "A2 Campo salino (sem dados: neutro)",
    "A3_app_nascente": "A3 APP de nascente (sem dados: neutro)", "A4_app_cursos_dagua": "A4 APP de cursos d'água (sem dados: neutro)",
    "A5_uso_cobertura": "A5 Uso e cobertura (sem dados: neutro)", "A6_elevacao": "A6 Elevação do terreno (sem dados: neutro)",
    "P1_receptores": "P1 Distância a receptores (desconsiderado)", "P2_acesso_viario": "P2 Acesso viário", "P3_rede_eletrica": "P3 Conexão elétrica",
    "P5_logistica": "P5 Logística de coleta" };
  var CEN_PESOS = {
    "Base (50 % ambiental / 50 % projeto)": PESOS,
    "Logística e energia (30/70)": { "A1_mangue": 5, "A2_campo_salino": 5, "A3_app_nascente": 5, "A4_app_cursos_dagua": 5, "A5_uso_cobertura": 5, "A6_elevacao": 5,
      "P1_receptores": 0, "P2_acesso_viario": 25, "P3_rede_eletrica": 20, "P5_logistica": 25 },
    "Pesos iguais": { "A1_mangue": 11, "A2_campo_salino": 11, "A3_app_nascente": 11, "A4_app_cursos_dagua": 11, "A5_uso_cobertura": 11, "A6_elevacao": 11,
      "P1_receptores": 0, "P2_acesso_viario": 12, "P3_rede_eletrica": 11, "P5_logistica": 12 } };

  /* Tipos de gerador que o visitante pode marcar no mapa: categoria do motor de cálculo + unidade da quantidade */
  var TIPOS = {
    escola: { nome: "Escola", cat: "escola", un: "alunos", padrao: 550, kg: 0.05 },
    creche: { nome: "Creche", cat: "escola", un: "crianças", padrao: 130, kg: 0.09 },
    saude: { nome: "Hospital / UPA", cat: "saude", un: "leitos", padrao: 50 },
    refeitorio: { nome: "Refeitório (indústria, quartel…)", cat: "industria", un: "refeições/dia", padrao: 300 },
    comercio: { nome: "Comércio de alimentos", cat: "comercio", un: "kg/dia de orgânico", padrao: 40 }
  };
  /* Dados locais: valor-padrão (Brasil) e explicação. O que o visitante não muda fica marcado como "padrão". */
  var LOCAIS = [
    { k: "chuva_mm_ano", nome: "Chuva média anual", un: "mm/ano", padrao: 1400, passo: 50, ajuda: "Usada no aproveitamento de água de chuva. Padrão: média aproximada do Brasil; veja a normal climatológica do INMET da cidade." },
    { k: "fv_kwh_kwp_d", nome: "Produção específica do solar FV", un: "kWh/kWp·dia", padrao: 4.5, passo: 0.1, ajuda: "Energia por kWp instalado por dia. Padrão: média do Brasil (≈ 4,5); consulte o atlas solar (CRESESB/INPE) do local." },
    { k: "rs_m2_vazio", nome: "Preço do terreno vazio (gleba)", un: "R$/m²", padrao: 100, passo: 10, ajuda: "Custo de aquisição se parte do empreendimento sair do terreno. Padrão genérico; use laudo ou anúncio da região." },
    { k: "cota_m", nome: "Cota do terreno", un: "m", padrao: 10, passo: 0.5, ajuda: "Altitude do terreno (referência de nível). Usada no perfil do terreno e na cota de arrasamento." },
    { k: "na_cheia_m", nome: "Nível d'água da cheia de projeto", un: "m", padrao: null, passo: 0.1, ajuda: "Cota da cheia de TR = 50 anos no curso d'água mais próximo. Sem informação, o simulador supõe 1 m abaixo do terreno (sem risco de cheia)." },
    { k: "ppu", nome: "Preço da água (cobrança pelo uso)", un: "R$/m³", padrao: 0, passo: 0.005, ajuda: "Preço público unitário do comitê de bacia. Sem informação, fica 0 (sem cobrança)." }
  ];

  // ------------------------------------------------------------------ montagem do pacote
  function fusoDe(lon) { return Math.floor((lon + 180) / 6) + 1; }
  function slug(t) { return String(t || "regiao").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "regiao"; }
  function pip(p, ring) {
    var dentro = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var a = ring[i], b = ring[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) dentro = !dentro;
    }
    return dentro;
  }
  function area(ring) { var s = 0; for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) s += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]); return Math.abs(s / 2); }
  function pertoSeg(p, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t)); return [a[0] + t * dx, a[1] + t * dy];
  }
  function pertoLinha(p, linha) {
    var best = null, dmin = Infinity;
    for (var i = 1; i < linha.length; i++) { var q = pertoSeg(p, linha[i - 1], linha[i]), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < dmin) { dmin = d; best = q; } }
    return { p: best || linha[0], d: dmin };
  }
  function centroide(ring) { var x = 0, y = 0, n = ring.length; ring.forEach(function (p) { x += p[0]; y += p[1]; }); return [x / n, y / n]; }
  /* orientação do lote: frente (lado y = 0 da moldura) voltada para o ponto de entrada */
  function angFrente(c, alvo) { var dx = c[0] - alvo[0], dy = c[1] - alvo[1], L = Math.hypot(dx, dy) || 1; return Math.atan2(dx / L, -dy / L) * 180 / Math.PI; }
  function rle(arr) { var out = [], v = arr[0], n = 0; for (var i = 0; i < arr.length; i++) { if (arr[i] === v) n++; else { out.push(v, n); v = arr[i]; n = 1; } } out.push(v, n); return out; }
  function kgDia(g) {
    var t = TIPOS[g.tipo], q = +g.qtd || 0;
    if (t.cat === "escola") return q * t.kg * GERADORES.DIAS_LETIVOS / 365;
    if (t.cat === "saude") return q * GERADORES.KG_LEITO;
    if (t.cat === "industria") return q * GERADORES.KG_REFEICAO * GERADORES.DIAS_IND / 365;
    return q * GERADORES.ADESAO_COMERCIO * GERADORES.DIAS_COM / 365;
  }

  /* entrada: { nome, municipio, uf, terreno: [[lat,lon]…], via: [[lat,lon]…], usina: {lat,lon,w,h}, eletro: {lat,lon,w,h},
               rede: [lat,lon] | null, rio: { linha: [[lat,lon]…], nome, q95, q710 } | null,
               geradores: [{ nome, tipo, qtd, lat, lon, fonte }], q_proj, locais: { chave: valor }, alterados: { chave: true },
               auto: resultado de buscar() (opcional): { vias, resid, redeLinhas, redePts, rios, elev, fontes, locais } } */
  function montar(e) {
    var A = e.auto || {};
    var lat0 = e.terreno.reduce(function (s, p) { return s + p[0]; }, 0) / e.terreno.length;
    var lon0 = e.terreno.reduce(function (s, p) { return s + p[1]; }, 0) / e.terreno.length;
    var fuso = fusoDe(lon0), hem = lat0 < 0 ? "S" : "N", G = root.GEO_CRIAR(fuso, hem);
    var U = function (p) { var u = G.toUTM(p[0], p[1]); return [Math.round(u[0] * 10) / 10, Math.round(u[1] * 10) / 10]; };
    var r1 = function (q) { return [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]; };
    var aoi = e.terreno.map(U); aoi.push(aoi[0].slice());
    var via = e.via.map(U), cU = U([e.usina.lat, e.usina.lon]), cE = U([e.eletro.lat, e.eletro.lon]);
    var ent = r1(pertoLinha(cE, via).p), entU = r1(pertoLinha(cU, via).p);   // ent: entrada do eletroposto (carros); entU: entrada dos caminhões
    var dirE = [cE[0] - ent[0], cE[1] - ent[1]], LdE = Math.hypot(dirE[0], dirE[1]) || 1;
    var passo = r1([ent[0] + 15 * dirE[0] / LdE, ent[1] + 15 * dirE[1] / LdE]);
    var fu = { cx: cU[0], cy: cU[1], w: +e.usina.w || 160, h: +e.usina.h || 120, ang: Math.round(angFrente(cU, entU) * 10) / 10, espelho: false };
    var fe = { cx: cE[0], cy: cE[1], w: +e.eletro.w || 30, h: +e.eletro.h || 40, ang: Math.round(angFrente(cE, ent) * 10) / 10, espelho: false };

    // vias, rede elétrica, residências e cursos d'água (OSM, quando buscados)
    var viasAuto = (A.vias || []).map(function (v) { return v.linha.map(U); }).filter(function (l) { return l.length > 1; });
    var redeLin = (A.redeLinhas || []).map(function (l) { return l.map(U); }).filter(function (l) { return l.length > 1; });
    var redePts = (A.redePts || []).map(U);
    var rede = e.rede ? U(e.rede) : null;
    if (!rede && redeLin.length) { var bp = null, bd = Infinity; redeLin.forEach(function (l) { var q = pertoLinha(cU, l); if (q.d < bd) { bd = q.d; bp = q.p; } }); rede = r1(bp); }
    if (!rede) rede = ent.slice();
    var resid = (A.resid || []).map(function (r) { var q = r.map(U); if (q[0][0] !== q[q.length - 1][0] || q[0][1] !== q[q.length - 1][1]) q.push(q[0].slice()); return q; });
    var rios = (A.rios || []).map(function (r) { return { nome: r.nome, faixa: r.faixa || 30, linha: r.linha.map(U) }; }).filter(function (r) { return r.linha.length > 1; });
    if (e.rio && e.rio.linha && e.rio.linha.length > 1) rios.push({ nome: e.rio.nome, faixa: +e.rio.faixa || 30, linha: e.rio.linha.map(U), desenhado: true });

    // geradores
    var pg = JSON.parse(JSON.stringify(GERADORES));
    var gs = e.geradores.map(function (g, i) {
      var t = TIPOS[g.tipo], u = U([g.lat, g.lon]), ch = "g" + (i + 1), q = +g.qtd || 0;
      if (t.cat === "escola") pg.ESCOLA[ch] = { alunos: q, kg_aluno: t.kg };
      else if (t.cat === "saude") pg.LEITOS[ch] = q;
      else if (t.cat === "industria") pg.REFEICOES[ch] = q;
      else pg.KG_COMERCIO[ch] = q;
      return { id: i + 1, nome: g.nome || (t.nome + " " + (i + 1)), x: u[0], y: u[1], setor: 0, fator_rede: 1.3, kg_ref: Math.round(kgDia(g) * 1e4) / 1e4, cat: t.cat, chave: ch };
    });
    var total = e.geradores.reduce(function (s, g) { return s + kgDia(g); }, 0) / 1000;

    // elevação: amostras (lat, lon, z) → cota do terreno e classes relativas (A6)
    var elev = (A.elev || []).filter(function (p) { return p[2] != null && isFinite(p[2]); }).map(function (p) { var u = U(p); return [u[0], u[1], +p[2]]; });
    var zEm = function (u) {   // inverso da distância com as 4 amostras mais próximas
      var viz = elev.map(function (p) { return [Math.hypot(p[0] - u[0], p[1] - u[1]), p[2]]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 4);
      if (viz[0][0] < 1) return viz[0][1];
      var sw = 0, sz = 0; viz.forEach(function (v) { var w = 1 / (v[0] * v[0]); sw += w; sz += w * v[1]; }); return sz / sw;
    };

    // grade do multicritério (0,0001°): fora da área = 255. Só as células do terreno são calculadas.
    var la = e.terreno.map(function (p) { return p[0]; }), lo = e.terreno.map(function (p) { return p[1]; });
    var mg = 0.004, dx = 0.0001;
    var lonA = Math.min.apply(null, lo) - mg, lonB = Math.max.apply(null, lo) + mg, latA = Math.min.apply(null, la) - mg, latB = Math.max.apply(null, la) + mg;
    var nc = Math.ceil((lonB - lonA) / dx), nr = Math.ceil((latB - latA) / dx), N = nc * nr;
    var dentro = new Uint8Array(N), p1 = new Uint8Array(N), p2 = new Uint8Array(N), p3 = new Uint8Array(N), a4 = new Uint8Array(N), zc = new Float32Array(N);
    var todasVias = viasAuto.concat([via]);
    var distLinhas = function (u, ls) { var d = Infinity; for (var j = 0; j < ls.length; j++) { var q = pertoLinha(u, ls[j]).d; if (q < d) d = q; } return d; };
    var distResid = function (u) {
      var d = Infinity;
      for (var j = 0; j < resid.length; j++) { var r = resid[j]; if (pip(u, r)) return 0; var q = pertoLinha(u, r).d; if (q < d) d = q; }
      return d;
    };
    var zs = [];
    for (var r = 0; r < nr; r++) for (var c = 0; c < nc; c++) {
      var i = r * nc + c, u = U([latB - (r + 0.5) * dx, lonA + (c + 0.5) * dx]);
      if (!pip(u, aoi)) continue;
      dentro[i] = 1;
      var dv = distLinhas(u, todasVias), dr = Math.min(Math.hypot(u[0] - rede[0], u[1] - rede[1]), distLinhas(u, redeLin));
      p2[i] = dv < 200 ? 9 : dv < 500 ? 7 : dv < 1000 ? 5 : 3;
      p3[i] = dr < 300 ? 9 : dr < 1000 ? 7 : dr < 3000 ? 5 : 3;
      var dres = resid.length ? distResid(u) : Infinity;
      p1[i] = dres < 500 ? 0 : dres < 1000 ? 5 : dres < 2000 ? 7 : 9;
      var app = 9;
      for (var k = 0; k < rios.length; k++) { var dd = pertoLinha(u, rios[k].linha).d; if (dd <= rios[k].faixa) { app = 0; break; } if (dd <= rios[k].faixa + 50) app = 5; }
      a4[i] = app;
      if (elev.length) { zc[i] = zEm(u); zs.push(zc[i]); }
    }
    var a6 = new Uint8Array(N);
    if (zs.length) {
      var ord = zs.slice().sort(function (a, b) { return a - b; }), qt = function (f) { return ord[Math.min(ord.length - 1, Math.floor(f * ord.length))]; };
      var q20 = qt(0.2), q40 = qt(0.4), q70 = qt(0.7), amp = ord[ord.length - 1] - ord[0];
      for (var i2 = 0; i2 < N; i2++) if (dentro[i2]) a6[i2] = amp < 1 ? 9 : zc[i2] < q20 ? 3 : zc[i2] < q40 ? 5 : zc[i2] < q70 ? 7 : 9;
    }
    var camada = function (v) { var a = new Uint8Array(N); for (var k = 0; k < N; k++) a[k] = dentro[k] ? (typeof v === "number" ? v : v[k]) : 255; return rle(a); };
    var grade = { lon0: lonA, lat1: latB, dx: dx, dy: dx, nc: nc, nr: nr, lat_ref: lat0, rle: {
      A1_mangue: camada(9), A2_campo_salino: camada(9), A3_app_nascente: camada(9), A4_app_cursos_dagua: camada(rios.length ? a4 : 9),
      A5_uso_cobertura: camada(9), A6_elevacao: camada(zs.length ? a6 : 9), P1_receptores: camada(resid.length ? p1 : 9),
      P2_acesso_viario: camada(p2), P3_rede_eletrica: camada(p3), P5_logistica: camada(7), aptidao_python: camada(9) } };

    // eixo dos cursos d'água (captação): pontos a cada 10 m em blocos de 500 m, como no estudo de caso
    var blocos = {};
    rios.forEach(function (rio) {
      var lr = rio.linha;
      for (var s = 1; s < lr.length; s++) {
        var a = lr[s - 1], b = lr[s], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 10));
        for (var k = 0; k <= n; k++) {
          var x = Math.round(a[0] + (b[0] - a[0]) * k / n), y = Math.round(a[1] + (b[1] - a[1]) * k / n), key = Math.floor(x / 500) + "," + Math.floor(y / 500);
          (blocos[key] || (blocos[key] = [])).push([x, y]);
        }
      }
    });
    var eixo = Object.keys(blocos).map(function (key) { var bk = key.split(","); return [+bk[0], +bk[1], blocos[key]]; });

    // camadas do mapa (GeoJSON em lon/lat): faixas de APP (retângulos por trecho + octógonos nos vértices) e áreas residenciais
    var ll = function (p) { var q = G.toLatLon(p[0], p[1]); return [Math.round(q[1] * 1e6) / 1e6, Math.round(q[0] * 1e6) / 1e6]; };
    var appFeat = rios.map(function (rio) {
      var w = rio.faixa, polys = [], l = rio.linha;
      for (var s = 1; s < l.length; s++) {
        var a = l[s - 1], b = l[s], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
        var nx = -(b[1] - a[1]) / L * w, ny = (b[0] - a[0]) / L * w;
        polys.push([[[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny], [a[0] + nx, a[1] + ny]].map(ll)]);
      }
      l.forEach(function (p) { var oc = []; for (var k = 0; k <= 8; k++) { var t = k * Math.PI / 4; oc.push(ll([p[0] + w * Math.cos(t), p[1] + w * Math.sin(t)])); } polys.push([oc]); });
      return { type: "Feature", properties: { faixa_m: w, nome: rio.nome || "" }, geometry: { type: "MultiPolygon", coordinates: polys } };
    });
    var residFeat = resid.map(function (r) { return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [r.map(ll)] } }; });

    var vazio = function () { return { type: "FeatureCollection", features: [] }; };
    var autoTem = function (k) { return A.fontes && A.fontes[k]; };
    var nomes = JSON.parse(JSON.stringify(NOMES_CRIT));
    if (rios.length) nomes.A4_app_cursos_dagua = "A4 APP de cursos d'água (faixa pela largura do rio)";
    if (zs.length) nomes.A6_elevacao = "A6 Elevação relativa no terreno (MDE 90 m)";
    if (resid.length) nomes.P1_receptores = "P1 Distância a residências (desconsiderado)";
    var dados = {
      aoi: [aoi], aoi_ha: area(aoi) / 1e4, geradores: gs, setores: ["Setor 1 – " + (e.municipio || e.nome)],
      params_geradores: pg, params_processo: JSON.parse(JSON.stringify(PROCESSO)),
      frame_usina: fu, frame_eletroposto: fe, acesso_usina: [entU, [fu.cx, fu.cy]], passagem: [ent, passo],
      residencial: resid, vias: todasVias, avenida: [via], rede_eletrica_pts: redePts.concat([rede]), rede_eletrica_linhas: redeLin,
      gj: { mangue: vazio(), campo_salino: vazio(), app_drenagem: { type: "FeatureCollection", features: appFeat },
        residencial: { type: "FeatureCollection", features: residFeat }, rotas_python: vazio() },
      grade: grade, pesos: JSON.parse(JSON.stringify(PESOS)), nomes_criterios: nomes, cenarios_pesos: JSON.parse(JSON.stringify(CEN_PESOS)),
      ref: { q_proj: +e.q_proj || Math.max(1, Math.round(total * 1.2)), total_t_d: total },
      eixo_canal: eixo, cessao: [], cessao_info: null,
      rios_linhas: rios.map(function (r) { return { nome: r.nome || "", faixa: r.faixa, linha: r.linha }; }), avenida_nome: e.viaNome || ""
    };

    var L_ = e.locais || {}, alt = e.alterados || {}, v = function (k, pad) { return L_[k] == null || L_[k] === "" ? pad : +L_[k]; };
    var cota = v("cota_m", 10), na = L_.na_cheia_m == null || L_.na_cheia_m === "" ? cota - 1 : +L_.na_cheia_m;
    var fontes = {}, fl = A.fontesLocais || {};
    LOCAIS.forEach(function (d) { fontes[d.k] = alt[d.k] ? "digitado" : (fl[d.k] || "padrão"); });
    fontes.terreno = "desenhado";
    fontes.via = e.viaFonte || "desenhado";
    fontes.lotes = "posicionados no mapa";
    fontes.rede = e.rede ? (e.redeFonte || "marcado no mapa") : redeLin.length ? "automático: linha mais próxima (" + autoTem("rede") + ")" : "padrão (rede junto à via)";
    fontes.rio = rios.length ? (autoTem("rios") ? "automático: " + rios.length + " curso(s) d'água (" + autoTem("rios") + "); vazões " + (e.rio && +e.rio.q95 ? "digitadas" : "não informadas") : "desenhado") : "não informado";
    var nAuto = e.geradores.filter(function (g) { return g.fonte === "osm"; }).length;
    fontes.geradores = gs.length + " gerador(es): " + (nAuto ? nAuto + " do OpenStreetMap com tamanho estimado, " : "") + (gs.length - nAuto) + " marcado(s) à mão";
    fontes.residencias = resid.length ? "automático: " + resid.length + " áreas/quadras com edificações (" + autoTem("resid") + ")" : "não informado";
    fontes.multicriterio = "A1–A3 e A5 neutros (sem mapa de mangue, nascentes e uso do solo); " + (rios.length ? "A4 pelas faixas de APP; " : "A4 neutro; ") + (zs.length ? "A6 pelo relevo" : "A6 neutro");
    fontes.solo = "padrão: perfil genérico, substituir por sondagem SPT";

    var id = "local-" + slug(e.nome) + "-" + Math.random().toString(36).slice(2, 6);
    var regiao = {
      _descricao: "Pacote de região criado no assistente do simulador.",
      id: id, versao: 1, nome: e.nome, nome_compacto: e.nome, nome_curto: e.municipio || e.nome, municipio: e.municipio || e.nome, uf: e.uf || "",
      local_documento: e.municipio || e.nome, criado_em: new Date().toISOString().slice(0, 10),
      origem: "Criada pelo visitante no assistente \"Nova região\" (dados desenhados, digitados e buscados em bases abertas).",
      estudo_de_caso: false, armazenamento_legado: false,
      utm: { fuso: fuso, hemisferio: hem, rotulo: "UTM " + fuso + hem },
      mapa: { centro: [Math.round(lat0 * 1e6) / 1e6, Math.round(lon0 * 1e6) / 1e6], zoom: 16 },
      arquivos: { dados: "dados.json", rotas_viarias: "rotas_viarias.json" },
      setores_curtos: [e.municipio || e.nome], base_mapa: null, fontes: fontes, atribuicao: A.atribuicao || [],
      parametros: {
        agua: { chuva_mm_ano: v("chuva_mm_ano", 1400), manancial: "m1", ppu: v("ppu", 0) },
        solo: { na_tr50: Math.round(na * 100) / 100, borda_livre: 0.4, fonte_cota: "mde", cota_mde: cota, na_freatico: 2.0,
          esp_sup: 1.0, esp_argila: 2.0, esp_areia: 6.0, gama_aterro: 19, gama_sup: 17, gama_argila: 15, cr: 0.2, cv_m2_ano: 1.0,
          rs_m3_aterro: 75, diques: false, cota_dique: 0, regulariz_m: 0.4 },
        mananciais: { m1: { nome: (e.rio && e.rio.nome) || "Curso d'água próximo (não informado)", q95: +(e.rio && e.rio.q95) || 0, q710: +(e.rio && e.rio.q710) || 0 } },
        cenario: { p: { fv_kwh_kwp_d: v("fv_kwh_kwp_d", 4.5) }, eco: { cabo_rs_mil_m: 0.55 },
          terra: { cessao: false, rs_m2_vazio: v("rs_m2_vazio", 100), rs_m2_ocupado: Math.max(600, v("rs_m2_vazio", 100) * 6) } }
      }
    };
    return { formato: "biogas-regiao-v1", regiao: regiao, dados: dados,
      rotas: { fonte: "região criada no assistente: sem trajetos pela rede viária (as distâncias usam linha reta × fator de rede)", origem_utm: [fu.cx, fu.cy], setores: [] } };
  }

  // ------------------------------------------------------------------ busca automática (Fase 2)
  /* Fontes abertas, chamadas direto do navegador (sem chave):
     - OpenStreetMap via Overpass API: vias, edificações e áreas residenciais, cursos d'água, rede elétrica e geradores;
     - Open-Meteo Elevation (Copernicus DEM GLO-90): cota do terreno e relevo relativo;
     - Open-Meteo Historical Weather (ERA5): chuva anual e radiação solar média de 10 anos. */
  var OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  var TAM_OSM = {   // tamanho padrão quando o OSM não informa (os mesmos do estudo de caso)
    school: ["escola", 550], kindergarten: ["creche", 130], hospital: ["saude", 50], clinic: ["saude", 15],
    supermarket: ["comercio", 40], greengrocer: ["comercio", 25], wholesale: ["comercio", 150], marketplace: ["comercio", 120] };
  var NAO_RESID = /^(industrial|warehouse|commercial|retail|office|school|university|college|hospital|church|cathedral|chapel|mosque|temple|public|civic|government|garage|garages|roof|shed|service|construction|ruins|hangar|stadium|parking|transportation|train_station|farm_auxiliary|barn|greenhouse|silo|storage_tank|kiosk|supermarket|sports_hall|toilets|bridge)$/;
  function comTempo(url, opt, ms) {
    var ctl = root.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, ms) : null;
    return fetch(url, Object.assign({}, opt || {}, ctl ? { signal: ctl.signal } : {})).then(function (r) {
      if (t) clearTimeout(t); if (!r.ok) throw new Error("HTTP " + r.status); return r.json();
    }, function (e) { if (t) clearTimeout(t); throw e.name === "AbortError" ? new Error("tempo esgotado") : e; });
  }
  function overpass(q) {
    var tenta = function (i) {
      return comTempo(OVERPASS[i], { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" } }, 120000)
        .catch(function (e) { if (i + 1 < OVERPASS.length) return tenta(i + 1); throw e; });
    };
    return tenta(0);
  }
  function caixa(terreno, m) {   // bbox (s, w, n, e) do terreno + margem em metros
    var la = terreno.map(function (p) { return p[0]; }), lo = terreno.map(function (p) { return p[1]; });
    var lat = (Math.min.apply(null, la) + Math.max.apply(null, la)) / 2, dlat = m / 110574, dlon = m / (111320 * Math.cos(lat * Math.PI / 180));
    return [Math.min.apply(null, la) - dlat, Math.min.apply(null, lo) - dlon, Math.max.apply(null, la) + dlat, Math.max.apply(null, lo) + dlon].map(function (v) { return v.toFixed(6); }).join(",");
  }
  function faixaAPP(tags) {   // Código Florestal (Lei 12.651/2012, art. 4º): faixa pela largura do curso d'água
    var w = parseFloat(String(tags.width || "").replace(",", "."));
    if (isFinite(w) && w > 0) return w < 10 ? 30 : w < 50 ? 50 : w < 200 ? 100 : w < 600 ? 200 : 500;
    return tags.waterway === "river" ? 50 : 30;
  }
  /* buscar(terreno, raio_km, aviso): devolve { vias, resid, redeLinhas, redePts, rios, geradores, elev, locais, fontesLocais, fontes, status, atribuicao } */
  function buscar(terreno, raioKm, aviso) {
    aviso = aviso || function () { };
    var out = { vias: [], resid: [], redeLinhas: [], redePts: [], rios: [], geradores: [], elev: [], locais: {}, fontesLocais: {}, fontes: {}, status: {}, atribuicao: [] };
    var hoje = new Date().toISOString().slice(0, 10);
    var lat0 = terreno.reduce(function (s, p) { return s + p[0]; }, 0) / terreno.length, lon0 = terreno.reduce(function (s, p) { return s + p[1]; }, 0) / terreno.length;
    var G = root.GEO_CRIAR(fusoDe(lon0), lat0 < 0 ? "S" : "N"), U = function (p) { return G.toUTM(p[0], p[1]); };
    var ringU = terreno.map(U), cU = U([lat0, lon0]);
    var perto = caixa(terreno, 1500), muitoPerto = caixa(terreno, 400), longe = caixa(terreno, raioKm * 1000);

    // 1. infraestrutura e entorno
    aviso("osm", "buscando…");
    var q1 = "[out:json][timeout:90];(" +
      "way[\"highway\"~\"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|road|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$\"](" + perto + ");" +
      "way[\"waterway\"~\"^(river|stream|canal|ditch|drain)$\"](" + perto + ");" +
      "way[\"power\"~\"^(line|minor_line)$\"](" + caixa(terreno, 3000) + ");" +
      "way[\"landuse\"=\"residential\"](" + perto + ");" +
      "way[\"building\"](" + muitoPerto + ");" +
      ");out geom qt;";
    var p1 = overpass(q1).then(function (d) {
      var cel = {}, ncel = 0;
      (d.elements || []).forEach(function (el) {
        if (el.type !== "way" || !el.geometry) return;
        var t = el.tags || {}, linha = el.geometry.map(function (g) { return [g.lat, g.lon]; });
        if (t.highway) out.vias.push({ nome: t.name || t.ref || "", tipo: t.highway, linha: linha });
        else if (t.waterway) out.rios.push({ nome: t.name || "", tipo: t.waterway, faixa: faixaAPP(t), linha: linha });
        else if (t.power) out.redeLinhas.push(linha);
        else if (t.landuse === "residential" && linha.length > 3) out.resid.push(linha);
        else if (t.building && !NAO_RESID.test(t.building) && !t.amenity && !t.shop) {
          // edificações residenciais agrupadas em quadras de 25 m (evita milhares de polígonos)
          var sx = 0, sy = 0; linha.forEach(function (p) { var u = U(p); sx += u[0]; sy += u[1]; });
          var cx = Math.floor(sx / linha.length / 25), cy = Math.floor(sy / linha.length / 25), k = cx + "," + cy;
          if (!cel[k] && ncel < 4000) { cel[k] = [cx, cy]; ncel++; }
        }
      });
      Object.keys(cel).forEach(function (k) {
        var c = cel[k], x0 = c[0] * 25, y0 = c[1] * 25;
        if (pip([x0 + 12.5, y0 + 12.5], ringU)) return;   // dentro do próprio terreno não conta como vizinho
        out.resid.push([[x0, y0], [x0 + 25, y0], [x0 + 25, y0 + 25], [x0, y0 + 25], [x0, y0]].map(function (u) { var q = G.toLatLon(u[0], u[1]); return [q[0], q[1]]; }));
      });
      out.fontes.vias = out.fontes.rios = out.fontes.rede = out.fontes.resid = "OpenStreetMap, " + hoje;
      out.status.osm = out.vias.length + " vias, " + out.rios.length + " cursos d'água, " + out.redeLinhas.length + " linhas de energia, " + out.resid.length + " áreas residenciais";
      aviso("osm", out.status.osm, true);
    }).catch(function (e) { out.status.osm = "falhou (" + e.message + ")"; aviso("osm", out.status.osm, false); });

    // 2. geradores no raio de coleta
    var p2 = p1.then(function () {
      aviso("ger", "buscando…");
      var q2 = "[out:json][timeout:90];(" +
        "nwr[\"amenity\"~\"^(school|kindergarten|hospital|clinic|marketplace)$\"](" + longe + ");" +
        "nwr[\"healthcare\"=\"hospital\"](" + longe + ");" +
        "nwr[\"shop\"~\"^(supermarket|greengrocer|wholesale)$\"](" + longe + ");" +
        ");out center tags qt;";
      return overpass(q2).then(function (d) {
        var vistos = {};
        (d.elements || []).forEach(function (el) {
          var t = el.tags || {}, lat = el.lat != null ? el.lat : el.center && el.center.lat, lon = el.lon != null ? el.lon : el.center && el.center.lon;
          if (lat == null) return;
          var chave = t.shop || (t.healthcare === "hospital" ? "hospital" : t.amenity), def = TAM_OSM[chave]; if (!def) return;
          if (Math.hypot(U([lat, lon])[0] - cU[0], U([lat, lon])[1] - cU[1]) > raioKm * 1000) return;
          var id = def[0] + ":" + (t.name || "") + ":" + Math.round(lat * 2000) + ":" + Math.round(lon * 2000);
          if (vistos[id]) return; vistos[id] = 1;
          var qtd = def[1];
          if (def[0] === "saude" && isFinite(parseInt(t.beds, 10))) qtd = parseInt(t.beds, 10);
          if ((def[0] === "escola" || def[0] === "creche") && isFinite(parseInt(t.capacity, 10))) qtd = parseInt(t.capacity, 10);
          out.geradores.push({ nome: t.name || (TIPOS[def[0]].nome + " (sem nome)"), tipo: def[0], qtd: qtd, lat: +(+lat).toFixed(6), lon: +(+lon).toFixed(6), fonte: "osm", osm: chave });
        });
        out.fontes.geradores = "OpenStreetMap, " + hoje;
        out.status.ger = out.geradores.length + " estabelecimentos em " + raioKm + " km";
        aviso("ger", out.status.ger, true);
      }).catch(function (e) { out.status.ger = "falhou (" + e.message + ")"; aviso("ger", out.status.ger, false); });
    });

    // 3. relevo: 10 × 10 amostras no terreno + 300 m
    aviso("elev", "buscando…");
    var bb = caixa(terreno, 300).split(",").map(Number), pts = [];
    for (var i = 0; i < 10; i++) for (var j = 0; j < 10; j++) pts.push([+(bb[0] + (bb[2] - bb[0]) * (i + 0.5) / 10).toFixed(5), +(bb[1] + (bb[3] - bb[1]) * (j + 0.5) / 10).toFixed(5)]);
    var p3 = comTempo("https://api.open-meteo.com/v1/elevation?latitude=" + pts.map(function (p) { return p[0]; }).join(",") + "&longitude=" + pts.map(function (p) { return p[1]; }).join(","), {}, 30000)
      .then(function (d) {
        var z = d.elevation || []; out.elev = pts.map(function (p, k) { return [p[0], p[1], z[k]]; }).filter(function (p) { return p[2] != null; });
        var dentroT = out.elev.filter(function (p) { return pip(U(p), ringU); });
        var base = dentroT.length ? dentroT : out.elev.slice().sort(function (a, b) { return Math.hypot(U(a)[0] - cU[0], U(a)[1] - cU[1]) - Math.hypot(U(b)[0] - cU[0], U(b)[1] - cU[1]); }).slice(0, 4);
        if (base.length) {
          out.locais.cota_m = Math.round(base.reduce(function (s, p) { return s + p[2]; }, 0) / base.length * 10) / 10;
          out.fontesLocais.cota_m = "automático: MDE Copernicus GLO-90 (Open-Meteo), média de " + base.length + " pontos";
        }
        var zz = out.elev.map(function (p) { return p[2]; });
        out.status.elev = "cota média " + (out.locais.cota_m != null ? out.locais.cota_m.toLocaleString("pt-BR") + " m" : "–") + " · variação " + (Math.max.apply(null, zz) - Math.min.apply(null, zz)).toFixed(1).replace(".", ",") + " m no entorno";
        out.fontes.elev = "Copernicus DEM GLO-90 via Open-Meteo";
        aviso("elev", out.status.elev, true);
      }).catch(function (e) { out.status.elev = "falhou (" + e.message + ")"; aviso("elev", out.status.elev, false); });

    // 4. clima: 10 anos completos de dados diários (ERA5)
    aviso("clima", "buscando…");
    var ano = new Date().getFullYear() - 1, ini = (ano - 9) + "-01-01", fim = ano + "-12-31";
    var p4 = comTempo("https://archive-api.open-meteo.com/v1/archive?latitude=" + lat0.toFixed(4) + "&longitude=" + lon0.toFixed(4) +
      "&start_date=" + ini + "&end_date=" + fim + "&daily=precipitation_sum,shortwave_radiation_sum&timezone=America%2FSao_Paulo", {}, 60000)
      .then(function (d) {
        var dl = d.daily || {}, pr = (dl.precipitation_sum || []).filter(function (v) { return v != null; }), rs = (dl.shortwave_radiation_sum || []).filter(function (v) { return v != null; });
        if (pr.length > 3000) {
          out.locais.chuva_mm_ano = Math.round(pr.reduce(function (s, v) { return s + v; }, 0) / (pr.length / 365.25) / 10) * 10;
          out.fontesLocais.chuva_mm_ano = "automático: Open-Meteo/ERA5, média " + ini.slice(0, 4) + "–" + fim.slice(0, 4);
        }
        if (rs.length > 3000) {
          var ghi = rs.reduce(function (s, v) { return s + v; }, 0) / rs.length / 3.6;   // MJ/m²·d → kWh/m²·d
          out.locais.fv_kwh_kwp_d = Math.round(ghi * 0.8 * 10) / 10;                     // desempenho global de 80 % (perdas, temperatura, inversor)
          out.fontesLocais.fv_kwh_kwp_d = "automático: radiação média " + ghi.toFixed(2).replace(".", ",") + " kWh/m²·dia (Open-Meteo/ERA5) × 0,80";
        }
        out.status.clima = (out.locais.chuva_mm_ano ? "chuva " + out.locais.chuva_mm_ano.toLocaleString("pt-BR") + " mm/ano" : "sem chuva") + " · " + (out.locais.fv_kwh_kwp_d ? "FV " + String(out.locais.fv_kwh_kwp_d).replace(".", ",") + " kWh/kWp·dia" : "sem radiação");
        out.fontes.clima = "Open-Meteo Historical Weather (ERA5)";
        aviso("clima", out.status.clima, true);
      }).catch(function (e) { out.status.clima = "falhou (" + e.message + ")"; aviso("clima", out.status.clima, false); });

    return Promise.all([p2, p3, p4]).then(function () {
      if (out.vias.length || out.geradores.length) out.atribuicao.push("© colaboradores do OpenStreetMap (ODbL)");
      if (out.elev.length) out.atribuicao.push("Copernicus DEM GLO-90 © DLR/Airbus, via Open-Meteo");
      if (out.fontes.clima) out.atribuicao.push("Dados climáticos: Open-Meteo (ERA5/Copernicus), CC BY 4.0");
      return out;
    });
  }

  // ------------------------------------------------------------------ seletor de região (topo)
  function seletor() {
    var sel = document.getElementById("sel-regiao"); if (!sel) return;
    var atual = root.REGIAO ? root.REGIAO.id : "";
    var op = function (v, t) { var o = document.createElement("option"); o.value = v; o.textContent = t; return o; };
    var montarLista = function (oficiais) {
      sel.innerHTML = "";
      var g1 = document.createElement("optgroup"); g1.label = "Regiões do projeto";
      oficiais.forEach(function (r) { g1.appendChild(op(r.id, r.nome + (r.uf ? " – " + r.uf : ""))); });
      sel.appendChild(g1);
      var loc = listar();
      if (loc.length) {
        var g2 = document.createElement("optgroup"); g2.label = "Criadas neste navegador";
        loc.forEach(function (r) { g2.appendChild(op(r.id, r.nome + (r.uf ? " – " + r.uf : ""))); });
        sel.appendChild(g2);
      }
      var g3 = document.createElement("optgroup"); g3.label = "Ações";
      g3.appendChild(op("__nova", "＋ Criar nova região…"));
      g3.appendChild(op("__importar", "Importar pacote de região (.json)…"));
      if (atual.indexOf("local-") === 0) { g3.appendChild(op("__exportar", "Baixar o pacote desta região (.json)")); g3.appendChild(op("__apagar", "Apagar esta região do navegador")); }
      sel.appendChild(g3);
      sel.value = atual;
    };
    fetch("regioes/index.json").then(function (r) { return r.ok ? r.json() : { regioes: [] }; })
      .catch(function () { return { regioes: [] }; })
      .then(function (ix) { montarLista(ix.regioes || []); });
    sel.onchange = function () {
      var v = sel.value; sel.value = atual;
      if (v === "__nova") return assistente();
      if (v === "__importar") return importar();
      if (v === "__exportar") return exportar(atual);
      if (v === "__apagar") {
        if (confirm("Apagar a região \"" + root.REGIAO.nome + "\" deste navegador? Os cenários salvos dela também deixam de aparecer.")) { apagar(atual); ir("santa-cruz"); }
        return;
      }
      if (v && v !== atual) ir(v);
    };
  }
  function ir(id) { var u = new URL(location.href); u.searchParams.set("regiao", id); location.href = u.toString(); }
  function baixar(nome, texto) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([texto], { type: "application/json" })); a.download = nome;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function exportar(id) {
    var p = obter(id); if (!p) return;
    baixar("regiao-" + id.replace(/^local-/, "") + ".json", JSON.stringify(p));
  }
  function importar() {
    var inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      f.text().then(function (t) {
        var p = JSON.parse(t);
        if (!p || p.formato !== "biogas-regiao-v1" || !p.regiao || !p.dados) throw new Error("o arquivo não é um pacote de região do simulador");
        if (String(p.regiao.id).indexOf("local-") !== 0) p.regiao.id = "local-" + slug(p.regiao.nome) + "-" + Math.random().toString(36).slice(2, 6);
        if (!salvar(p)) throw new Error("não coube no armazenamento do navegador");
        ir(p.regiao.id);
      }).catch(function (e) { alert("Não foi possível importar: " + e.message); });
    };
    inp.click();
  }

  // ------------------------------------------------------------------ assistente
  var PASSOS = [
    { k: "local", t: "Local", d: "Dê um nome à região e encontre o lugar no mapa." },
    { k: "terreno", t: "Terreno", d: "Clique no mapa para desenhar o contorno do terreno disponível (no mínimo 3 pontos)." },
    { k: "busca", t: "Buscar dados", d: "O simulador busca em bases abertas as vias, edificações, rios, rede elétrica, geradores de resíduo, relevo e clima em volta do terreno. Você confere e corrige nos próximos passos." },
    { k: "via", t: "Via de acesso", d: "Clique numa via cinza do OpenStreetMap para escolhê-la, ou clique no mapa ao longo da rua para desenhá-la (no mínimo 2 pontos)." },
    { k: "lotes", t: "Usina e eletroposto", d: "Escolha o lote e clique no mapa para posicioná-lo. A frente de cada lote fica voltada para a via." },
    { k: "infra", t: "Energia e água", d: "Confira o ponto da rede elétrica e o curso d'água mais próximo. Você pode marcar outro ponto ou desenhar um curso d'água que não apareceu." },
    { k: "ger", t: "Geradores de resíduo", d: "Confira os estabelecimentos encontrados e marque no mapa os que faltarem." },
    { k: "locais", t: "Dados locais", d: "Confira os valores do local. Cada um mostra se veio da busca, se foi digitado ou se ficou no padrão." },
    { k: "rev", t: "Revisão", d: "Confira o resumo e crie a região." }
  ];
  var UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(v, d) { return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }

  function estilo() {
    if (document.getElementById("na-estilo")) return;
    var st = document.createElement("style"); st.id = "na-estilo";
    st.textContent = [
      "#na{position:fixed;inset:0;z-index:5000;background:#fff;display:flex;font:14px 'Segoe UI',Arial,sans-serif;color:#0b0b0b}",
      "#na .na-lado{width:390px;max-width:42vw;display:flex;flex-direction:column;border-right:1px solid #dcdbd6;background:#fcfcfb}",
      "#na .na-topo{background:#1f5c47;color:#fff;padding:12px 16px}#na .na-topo h2{margin:0;font-size:17px}#na .na-topo p{margin:2px 0 0;opacity:.85;font-size:12.5px}",
      "#na .na-passos{display:flex;gap:4px;padding:10px 16px 0;flex-wrap:wrap}#na .na-passos i{flex:1;min-width:24px;height:5px;border-radius:3px;background:#dcdbd6}#na .na-passos i.f{background:#1f5c47}",
      "#na .na-corpo{flex:1;overflow:auto;padding:12px 16px}#na h3{margin:4px 0 4px;font-size:15px}#na .na-d{color:#52514e;margin:0 0 12px}",
      "#na label{display:block;margin:8px 0 3px;font-weight:600;font-size:12.5px}#na input,#na select{width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #c9c8c2;border-radius:6px;font:inherit}",
      "#na input[type=checkbox]{width:auto}#na .na-l{display:flex;gap:6px;align-items:center}#na .na-l>*{flex:1}#na button{font:inherit;padding:7px 12px;border-radius:7px;border:1px solid #1f5c47;background:#1f5c47;color:#fff;cursor:pointer}",
      "#na button.sec{background:#fff;color:#1f5c47}#na button.lig{outline:3px solid #eda100}#na button:disabled{opacity:.45;cursor:default}",
      "#na .na-pe{display:flex;gap:8px;padding:12px 16px;border-top:1px solid #dcdbd6}#na .na-pe .esp{flex:1}",
      "#na .na-mapa{flex:1;position:relative}#na #na-map{position:absolute;inset:0}#na .na-dica{position:absolute;z-index:500;left:50%;transform:translateX(-50%);top:10px;background:rgba(11,11,11,.78);color:#fff;padding:6px 12px;border-radius:16px;font-size:13px;pointer-events:none}",
      "#na .na-res{list-style:none;padding:0;margin:8px 0}#na .na-res li{padding:6px 8px;border:1px solid #e3e2dd;border-radius:6px;margin-bottom:5px;display:flex;gap:6px;align-items:center}",
      "#na .na-res li span{flex:1}#na .na-res li button{padding:2px 8px}#na .nota{color:#7a7974;font-size:12px;margin:4px 0}#na .tag{font-size:11px;padding:1px 6px;border-radius:8px;background:#e6efeb;color:#1f5c47;margin-left:4px;font-weight:400}",
      "#na .tag.pad{background:#fff2db;color:#8a5200}#na .tag.aut{background:#e3efff;color:#1d4f91}#na .na-busca{position:relative}#na .na-sug{list-style:none;margin:2px 0 0;padding:0;border:1px solid #dcdbd6;border-radius:6px;max-height:180px;overflow:auto}",
      "#na .na-sug li{padding:6px 8px;cursor:pointer;border-bottom:1px solid #eee}#na .na-sug li:hover{background:#e6efeb}#na table{border-collapse:collapse;width:100%;font-size:12.5px}#na td{padding:4px;border-bottom:1px solid #eee;vertical-align:top}",
      "#na .st{display:flex;gap:8px;padding:6px 0;border-bottom:1px solid #eee}#na .st b{flex:0 0 150px}#na .st.ok span{color:#1a7f37}#na .st.falha span{color:#c62828}",
      "#na details{margin:6px 0}#na summary{cursor:pointer;color:#1f5c47}",
      "#na .erro{color:#c62828}@media (max-width:760px){#na{flex-direction:column-reverse}#na .na-lado{width:auto;max-width:none;height:55vh}#na .na-mapa{min-height:45vh}}"
    ].join("\n");
    document.head.appendChild(st);
  }

  function assistente() {
    if (!root.L) { alert("O mapa não carregou; verifique a conexão."); return; }
    estilo();
    var E = { nome: "", municipio: "", uf: "", terreno: [], via: [], viaFonte: "desenhado", usina: null, eletro: null, rede: null, redeFonte: "",
      rio: { linha: [], nome: "", q95: "", q710: "" }, geradores: [], q_proj: "", locais: {}, alterados: {}, tipoGer: "escola", modoLote: "usina",
      modoInfra: "rede", dimU: { w: 160, h: 120 }, dimE: { w: 30, h: 40 }, raio: 10, auto: null, buscando: false, st: {} };
    var passo = 0, PK = function () { return PASSOS[passo].k; };
    var box = document.createElement("div"); box.id = "na";
    box.innerHTML = "<div class='na-lado'><div class='na-topo'><h2>Nova região</h2><p>Crie o estudo para outro terreno do Brasil. Fica salvo neste navegador.</p></div>" +
      "<div class='na-passos' id='na-passos'></div><div class='na-corpo' id='na-corpo'></div>" +
      "<div class='na-pe'><button class='sec' id='na-sair'>Cancelar</button><span class='esp'></span><button class='sec' id='na-volta'>Voltar</button><button id='na-segue'>Avançar</button></div></div>" +
      "<div class='na-mapa'><div id='na-map'></div><div class='na-dica' id='na-dica'></div></div>";
    document.body.appendChild(box);
    document.body.style.overflow = "hidden";

    var map = L.map("na-map", { zoomControl: true }).setView((root.REGIAO && root.REGIAO.mapa && root.REGIAO.mapa.centro) || [-15.8, -47.9], root.REGIAO ? 13 : 4);
    var esri = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19, attribution: "Esri World Imagery" });
    var osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 20, maxNativeZoom: 19, attribution: "© OpenStreetMap" });
    esri.addTo(map); L.control.layers({ "Satélite (Esri)": esri, "OpenStreetMap": osm }, {}, { position: "topright" }).addTo(map);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19 }).addTo(map);
    var camAuto = L.layerGroup().addTo(map), cam = L.layerGroup().addTo(map);
    setTimeout(function () { map.invalidateSize(); }, 50);

    var $ = function (s) { return box.querySelector(s); };
    function dica(t) { var d = $("#na-dica"); d.textContent = t || ""; d.style.display = t ? "block" : "none"; }
    function sair() { map.remove(); box.remove(); document.body.style.overflow = ""; }
    $("#na-sair").onclick = function () { if (!E.terreno.length || confirm("Sair sem criar a região?")) sair(); };

    // ---- geometria auxiliar em lat/lon (metros locais)
    function utmDe(p) { var G = root.GEO_CRIAR(fusoDe(p[1]), p[0] < 0 ? "S" : "N"); return G.toUTM(p[0], p[1]); }
    function centroT() { return [E.terreno.reduce(function (s, p) { return s + p[0]; }, 0) / E.terreno.length, E.terreno.reduce(function (s, p) { return s + p[1]; }, 0) / E.terreno.length]; }
    function pertoLL(p, linha) {
      var k = Math.cos(p[0] * Math.PI / 180), best = null, dmin = Infinity;
      for (var i = 1; i < linha.length; i++) {
        var a = [linha[i - 1][1] * k, linha[i - 1][0]], b = [linha[i][1] * k, linha[i][0]], q = pertoSeg([p[1] * k, p[0]], a, b), d = Math.hypot(q[0] - p[1] * k, q[1] - p[0]);
        if (d < dmin) { dmin = d; best = [q[1], q[0] / k]; }
      }
      return { p: best, m: dmin * 110574 };
    }
    function retangulo(c, dim, alvo) {
      if (!c) return null;
      var G = root.GEO_CRIAR(fusoDe(c.lon), c.lat < 0 ? "S" : "N"), u = G.toUTM(c.lat, c.lon);
      var a = alvo ? G.toUTM(alvo[0], alvo[1]) : [u[0], u[1] - 100];
      var t = angFrente(u, a) * Math.PI / 180, ex = [Math.cos(t), Math.sin(t)], ey = [Math.sin(t), -Math.cos(t)];
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (k) {
        var x = u[0] + k[0] * dim.w / 2 * ex[0] + k[1] * dim.h / 2 * ey[0], y = u[1] + k[0] * dim.w / 2 * ex[1] + k[1] * dim.h / 2 * ey[1];
        return G.toLatLon(x, y);
      });
    }
    function entradaLL(c) { return c && E.via.length >= 2 ? pertoLL([c.lat, c.lon], E.via).p : null; }

    // ---- desenho
    var ROT_VIA = { motorway: "rodovia", trunk: "rodovia", primary: "via arterial", secondary: "via coletora", tertiary: "via coletora", residential: "rua", unclassified: "estrada", service: "via de serviço", living_street: "rua", road: "via" };
    function desenharAuto() {
      camAuto.clearLayers(); var A = E.auto; if (!A) return;
      A.resid.forEach(function (r) { L.polygon(r, { color: "#e8a65c", weight: 0.5, fillColor: "#f2cc95", fillOpacity: 0.35, interactive: false }).addTo(camAuto); });
      A.rios.forEach(function (r) { L.polyline(r.linha, { color: "#2fa8ff", weight: 3, opacity: 0.9 }).bindTooltip((r.nome || "curso d'água sem nome") + " · APP " + r.faixa + " m").addTo(camAuto); });
      A.redeLinhas.forEach(function (l) { L.polyline(l, { color: "#eda100", weight: 2, dashArray: "4 4", interactive: false }).addTo(camAuto); });
      var naVia = PK() === "via";
      A.vias.forEach(function (v) {
        var pl = L.polyline(v.linha, { color: "#8f8f8f", weight: naVia ? 6 : 2, opacity: naVia ? 0.75 : 0.5, bubblingMouseEvents: false, interactive: naVia })
          .bindTooltip((v.nome || "sem nome") + " · " + (ROT_VIA[v.tipo] || v.tipo));
        if (naVia) pl.on("click", function () { E.via = v.linha.map(function (p) { return p.slice(); }); E.viaNome = v.nome || ""; E.viaFonte = "automático: OpenStreetMap (" + (v.nome || v.tipo) + ")"; desenhar(); render(); });
        pl.addTo(camAuto);
      });
    }
    function desenhar() {
      desenharAuto(); cam.clearLayers();
      if (E.terreno.length) {
        (E.terreno.length > 2 ? L.polygon(E.terreno, { color: "#ffd54a", weight: 2.5, fillOpacity: 0.12, interactive: false }) : L.polyline(E.terreno, { color: "#ffd54a", weight: 2.5, interactive: false })).addTo(cam);
        E.terreno.forEach(function (p) { L.circleMarker(p, { radius: 4, color: "#ffd54a", fillOpacity: 1, interactive: false }).addTo(cam); });
      }
      if (E.via.length) { L.polyline(E.via, { color: "#ffffff", weight: 7, opacity: 0.95, interactive: false }).addTo(cam); L.polyline(E.via, { color: "#c0392b", weight: 3, dashArray: "8 6", interactive: false }).addTo(cam); }
      [["usina", E.dimU, "#c0392b", "Usina"], ["eletro", E.dimE, "#2a78d6", "Eletroposto"]].forEach(function (z) {
        var c = E[z[0]]; if (!c) return;
        L.polygon(retangulo(c, z[1], entradaLL(c)), { color: z[2], weight: 2, fillOpacity: 0.35, interactive: false }).bindTooltip(z[3], { permanent: true, direction: "center" }).addTo(cam);
      });
      if (E.rede) L.circleMarker(E.rede, { radius: 7, color: "#eda100", fillColor: "#eda100", fillOpacity: 1 }).bindTooltip("Rede MT").addTo(cam);
      if (E.rio.linha.length) L.polyline(E.rio.linha, { color: "#2fa8ff", weight: 4 }).bindTooltip(E.rio.nome || "Curso d'água").addTo(cam);
      E.geradores.forEach(function (g, i) {
        L.circleMarker([g.lat, g.lon], { radius: g.fonte === "osm" ? 4 : 6, color: "#fff", weight: 1.5, fillColor: g.fonte === "osm" ? "#0f8a5f" : "#1baf7a", fillOpacity: 1 })
          .bindTooltip((i + 1) + ". " + esc(g.nome) + " · " + fmt(kgDia(g), 0) + " kg/dia" + (g.fonte === "osm" ? " · OSM" : "")).addTo(cam);
      });
    }
    map.on("click", function (ev) {
      var p = [Math.round(ev.latlng.lat * 1e6) / 1e6, Math.round(ev.latlng.lng * 1e6) / 1e6], k = PK();
      if (k === "terreno") E.terreno.push(p);
      else if (k === "via") { if (E.viaFonte !== "desenhado") { E.via = []; E.viaFonte = "desenhado"; } E.via.push(p); }
      else if (k === "lotes") { var d = E.modoLote === "usina" ? "usina" : "eletro"; E[d] = { lat: p[0], lon: p[1] }; if (d === "usina") E.modoLote = "eletro"; }
      else if (k === "infra") { if (E.modoInfra === "rede") { E.rede = p; E.redeFonte = "marcado no mapa"; } else E.rio.linha.push(p); }
      else if (k === "ger") { var t = TIPOS[E.tipoGer]; E.geradores.push({ nome: t.nome + " " + (E.geradores.length + 1), tipo: E.tipoGer, qtd: t.padrao, lat: p[0], lon: p[1], fonte: "mão" }); }
      else return;
      desenhar(); render();
    });

    // ---- sugestões a partir da busca, ao entrar em cada passo
    function sugerir(k) {
      var A = E.auto, c = E.terreno.length ? centroT() : null;
      if (k === "via" && A && !E.via.length && A.vias.length) {
        var peso = { service: 300, living_street: 50, residential: 0, unclassified: 0 }, best = null, bd = Infinity;
        A.vias.forEach(function (v) { var d = pertoLL(c, v.linha).m + (peso[v.tipo] || 0); if (d < bd) { bd = d; best = v; } });
        if (best) { E.via = best.linha.map(function (p) { return p.slice(); }); E.viaNome = best.nome || ""; E.viaFonte = "automático: OpenStreetMap (" + (best.nome || best.tipo) + ")"; }
      }
      if (k === "lotes" && c && !E.usina) {
        E.usina = { lat: c[0], lon: c[1] };
        var en = E.via.length > 1 ? pertoLL(c, E.via).p : null;
        if (en) { var dm = Math.hypot((c[0] - en[0]) * 110574, (c[1] - en[1]) * 111320 * Math.cos(c[0] * Math.PI / 180)) || 1, f = Math.min(0.9, 40 / dm); E.eletro = { lat: en[0] + (c[0] - en[0]) * f, lon: en[1] + (c[1] - en[1]) * f }; }
        E.modoLote = "usina";
      }
      if (k === "infra" && A && c) {
        if (!E.rede && A.redeLinhas.length) { var bp = null, bd2 = Infinity; A.redeLinhas.forEach(function (l) { var q = pertoLL(c, l); if (q.m < bd2) { bd2 = q.m; bp = q.p; } }); if (bp) { E.rede = [+bp[0].toFixed(6), +bp[1].toFixed(6)]; E.redeFonte = "automático: linha de energia do OSM a " + fmt(bd2, 0) + " m"; } }
        if (!E.rio.nome && A.rios.length) { var br = null, bd3 = Infinity; A.rios.forEach(function (r) { var q = pertoLL(c, r.linha); if (q.m < bd3) { bd3 = q.m; br = r; } }); if (br) E.rio.nome = br.nome || "curso d'água sem nome (OSM)"; E.rioDist = bd3; }
      }
      if (k === "ger" && A && !E.gerAuto) { E.gerAuto = true; E.geradores = A.geradores.map(function (g) { return Object.assign({}, g); }).concat(E.geradores); }
      if (k === "locais" && A && !E.locAuto) { E.locAuto = true; Object.keys(A.locais).forEach(function (kk) { if (!E.alterados[kk]) E.locais[kk] = A.locais[kk]; }); }
    }

    // ---- painéis
    function areaHa() { if (E.terreno.length < 3) return 0; return area(E.terreno.map(utmDe)) / 1e4; }
    function kmLinha(l) { var s = 0; for (var i = 1; i < l.length; i++) s += map.distance(l[i - 1], l[i]); return s / 1000; }
    function dentroTerreno(c) { return c && E.terreno.length >= 3 && pip([c.lon, c.lat], E.terreno.map(function (p) { return [p[1], p[0]]; })); }
    function totalTd() { return E.geradores.reduce(function (s, g) { return s + kgDia(g); }, 0) / 1000; }
    function valido() {
      var k = PK();
      if (k === "local") return E.nome.trim() && E.municipio.trim() && E.uf ? "" : "Preencha nome, município e UF.";
      if (k === "terreno") return E.terreno.length >= 3 ? "" : "Marque pelo menos 3 pontos do contorno.";
      if (k === "busca") return E.buscando ? "Aguarde o fim da busca." : "";
      if (k === "via") return E.via.length >= 2 ? "" : "Escolha uma via cinza ou marque pelo menos 2 pontos da via.";
      if (k === "lotes") return E.usina && E.eletro ? "" : "Posicione a usina e o eletroposto.";
      if (k === "ger") return E.geradores.length ? "" : "Marque pelo menos um gerador.";
      return "";
    }
    function tagFonte(k) {
      if (E.alterados[k]) return "<span class='tag'>digitado</span>";
      if (E.auto && E.auto.fontesLocais[k] && E.locais[k] === E.auto.locais[k]) return "<span class='tag aut'>automático</span>";
      return "<span class='tag pad'>padrão</span>";
    }
    function render() {
      var k = PK();
      $("#na-passos").innerHTML = PASSOS.map(function (p, i) { return "<i class='" + (i <= passo ? "f" : "") + "' title='" + esc(p.t) + "'></i>"; }).join("");
      var h = "<h3>" + (passo + 1) + ". " + esc(PASSOS[passo].t) + "</h3><p class='na-d'>" + esc(PASSOS[passo].d) + "</p>";
      if (k === "local") {
        h += "<label>Nome da região</label><input id='na-nome' placeholder='ex.: Distrito Industrial de Anápolis' value='" + esc(E.nome) + "'>" +
          "<div class='na-l'><div><label>Município</label><input id='na-mun' value='" + esc(E.municipio) + "'></div><div style='flex:0 0 80px'><label>UF</label><select id='na-uf'><option value=''>–</option>" +
          UFS.map(function (u) { return "<option" + (u === E.uf ? " selected" : "") + ">" + u + "</option>"; }).join("") + "</select></div></div>" +
          "<label>Buscar endereço ou lugar</label><div class='na-busca'><div class='na-l'><input id='na-q' placeholder='rua, bairro ou cidade'><button id='na-buscar' style='flex:0 0 auto'>Buscar</button></div><ul class='na-sug' id='na-sug' hidden></ul></div>" +
          "<p class='nota'>A busca usa o OpenStreetMap (Nominatim). Você também pode arrastar e dar zoom no mapa até achar o terreno.</p>";
        dica("Encontre o terreno no mapa");
      } else if (k === "terreno") {
        var ha = areaHa();
        h += "<p><b>" + E.terreno.length + "</b> ponto(s) · área <b>" + fmt(ha, 2) + " ha</b></p>" +
          "<div class='na-l'><button class='sec' id='na-desf'>Desfazer ponto</button><button class='sec' id='na-limpa'>Limpar</button></div>" +
          (ha && ha < 2.5 ? "<p class='nota erro'>A usina-padrão (160 × 120 m) e o eletroposto ocupam cerca de 2 ha: o terreno parece pequeno.</p>" : "") +
          (ha > 300 ? "<p class='nota erro'>Terreno muito grande: desenhe só a área disponível para a usina (a grade do multicritério fica pesada).</p>" : "") +
          "<p class='nota'>O terreno é a área disponível para implantar a usina e o eletroposto, como a área oficial do estudo de caso.</p>";
        dica("Clique para marcar os cantos do terreno");
      } else if (k === "busca") {
        var linha = function (id, nome) {
          var s = E.st[id] || {}; return "<div class='st " + (s.ok === true ? "ok" : s.ok === false ? "falha" : "") + "'><b>" + nome + "</b><span>" + esc(s.t || (E.auto ? "–" : "aguardando")) + "</span></div>";
        };
        h += "<label>Raio de coleta para procurar geradores (km)</label><input type='number' min='1' max='30' step='1' id='na-raio' value='" + E.raio + "'>" +
          "<div style='margin:10px 0'><button id='na-busque'" + (E.buscando ? " disabled" : "") + ">" + (E.auto ? "Buscar de novo" : "Buscar dados") + "</button></div>" +
          linha("osm", "Vias, rios, energia e casas") + linha("ger", "Geradores de resíduo") + linha("elev", "Relevo") + linha("clima", "Chuva e sol") +
          "<p class='nota'>Fontes: OpenStreetMap (Overpass API), Copernicus DEM GLO-90 e ERA5 (Open-Meteo). Em cidades grandes a busca pode levar até 1 minuto. Se alguma fonte falhar, siga em frente: o item fica com o valor padrão e você pode desenhar ou digitar.</p>" +
          "<p class='nota'>O OpenStreetMap é feito por voluntários e pode estar incompleto, principalmente em periferias e zonas rurais. Confira tudo nos próximos passos.</p>";
        dica(E.auto ? "" : "Clique em Buscar dados ou avance para fazer tudo à mão");
      } else if (k === "via") {
        h += "<p>Via escolhida: <b>" + (E.via.length >= 2 ? esc(E.viaFonte) + " · " + fmt(kmLinha(E.via), 2) + " km" : "nenhuma") + "</b></p>" +
          "<div class='na-l'><button class='sec' id='na-desf'>Desfazer ponto</button><button class='sec' id='na-limpa'>Limpar</button></div>" +
          (E.auto && E.auto.vias.length ? "<p class='nota'>" + E.auto.vias.length + " vias do OpenStreetMap aparecem em cinza. A sugestão é a mais próxima do terreno; clique em outra para trocar.</p>" : "<p class='nota'>Sem vias do OpenStreetMap: desenhe a via clicando ao longo dela.</p>") +
          "<p class='nota'>A via define o ponto de entrada de cada lote (o ponto da via mais perto dele). As demais vias entram no critério de acesso viário do multicritério.</p>";
        dica("Clique numa via cinza ou ao longo da rua");
      } else if (k === "lotes") {
        var d = function (kk, dim) {
          return "<div class='na-l'><div><label>Largura (m)</label><input type='number' min='10' step='5' id='na-" + kk + "w' value='" + dim.w + "'></div><div><label>Profundidade (m)</label><input type='number' min='10' step='5' id='na-" + kk + "h' value='" + dim.h + "'></div></div>";
        };
        h += "<div class='na-l'><button id='na-mu' class='" + (E.modoLote === "usina" ? "lig" : "sec") + "'>Posicionar usina</button><button id='na-me' class='" + (E.modoLote === "eletro" ? "lig" : "sec") + "'>Posicionar eletroposto</button></div>" +
          "<h3 style='margin-top:12px'>Usina" + (E.usina ? (dentroTerreno(E.usina) ? " <span class='tag'>no terreno</span>" : " <span class='tag pad'>fora do terreno</span>") : "") + "</h3>" + d("u", E.dimU) +
          "<h3 style='margin-top:12px'>Eletroposto" + (E.eletro ? (dentroTerreno(E.eletro) ? " <span class='tag'>no terreno</span>" : " <span class='tag pad'>fora do terreno</span>") : "") + "</h3>" + d("e", E.dimE) +
          "<p class='nota'>Sugestão inicial: usina no centro do terreno e eletroposto junto à entrada. Depois de criada a região, você ainda pode arrastar e girar os lotes no simulador.</p>";
        dica(E.modoLote === "usina" ? "Clique onde fica o centro da usina" : "Clique onde fica o centro do eletroposto");
      } else if (k === "infra") {
        var A = E.auto;
        h += "<div class='na-l'><button id='na-mr' class='" + (E.modoInfra === "rede" ? "lig" : "sec") + "'>Marcar rede elétrica</button><button id='na-mrio' class='" + (E.modoInfra === "rio" ? "lig" : "sec") + "'>Desenhar curso d'água</button></div>" +
          "<p>Rede MT: <b>" + (E.rede ? esc(E.redeFonte || "marcada") : "não marcada (supõe rede junto à via)") + "</b></p>" +
          (A ? "<p class='nota'>Do OpenStreetMap: " + A.redeLinhas.length + " linha(s) de energia (laranja tracejado) e " + A.rios.length + " curso(s) d'água (azul), já incluídos com as faixas de APP." + (E.rioDist != null ? " O mais próximo está a " + fmt(E.rioDist, 0) + " m do centro do terreno." : "") + "</p>" : "") +
          "<label>Manancial para captação (nome)</label><input id='na-rion' value='" + esc(E.rio.nome) + "' placeholder='ex.: Rio Meia Ponte'>" +
          "<div class='na-l'><div><label>Q95 (m³/s)</label><input type='number' step='0.01' min='0' id='na-q95' value='" + esc(E.rio.q95) + "'></div><div><label>Q7,10 (m³/s)</label><input type='number' step='0.01' min='0' id='na-q710' value='" + esc(E.rio.q710) + "'></div></div>" +
          "<p>Curso d'água desenhado à mão: <b>" + (E.rio.linha.length ? E.rio.linha.length + " pontos" : "nenhum") + "</b></p>" +
          "<div class='na-l' style='margin-top:4px'><button class='sec' id='na-limpar'>Limpar " + (E.modoInfra === "rede" ? "rede" : "curso desenhado") + "</button></div>" +
          "<p class='nota'>As vazões vêm do plano de bacia ou do órgão gestor (ANA ou órgão estadual) e não são buscadas automaticamente. Sem elas, a captação superficial aparece como indisponível e a água vem da rede pública.</p>";
        dica(E.modoInfra === "rede" ? "Clique no poste ou linha de média tensão mais próxima" : "Clique ao longo do curso d'água");
      } else if (k === "ger") {
        var t = totalTd(), porTipo = {};
        E.geradores.forEach(function (g) { var o = porTipo[g.tipo] || (porTipo[g.tipo] = { n: 0, kg: 0, osm: 0 }); o.n++; o.kg += kgDia(g); if (g.fonte === "osm") o.osm++; });
        h += "<table>" + Object.keys(TIPOS).filter(function (tp) { return porTipo[tp]; }).map(function (tp) {
          var o = porTipo[tp]; return "<tr><td>" + TIPOS[tp].nome + "</td><td>" + o.n + (o.osm ? " (" + o.osm + " OSM)" : "") + "</td><td>" + fmt(o.kg, 0) + " kg/dia</td><td><button class='sec' data-gtipo='" + tp + "' title='Remover todos deste tipo'>✕</button></td></tr>";
        }).join("") + "</table>" +
          "<p>Total: <b>" + fmt(t, 2) + " t/dia</b> (média anual) · " + E.geradores.length + " geradores</p>" +
          "<details" + (E.geradores.length <= 12 ? " open" : "") + "><summary>Ver e editar a lista</summary><ul class='na-res'>" + E.geradores.map(function (g, i) {
            return "<li><span><input data-gn='" + i + "' value='" + esc(g.nome) + "' style='margin-bottom:4px'><span class='na-l'><input type='number' min='0' data-gq='" + i + "' value='" + g.qtd + "'><small style='flex:0 0 auto'>" + TIPOS[g.tipo].un + " · " + fmt(kgDia(g), 0) + " kg/dia" + (g.fonte === "osm" ? " · OSM" : "") + "</small></span></span><button class='sec' data-gx='" + i + "'>✕</button></li>";
          }).join("") + "</ul></details>" +
          "<label>Tipo do próximo gerador marcado à mão</label><select id='na-tipo'>" + Object.keys(TIPOS).map(function (kk) { return "<option value='" + kk + "'" + (kk === E.tipoGer ? " selected" : "") + ">" + TIPOS[kk].nome + "</option>"; }).join("") + "</select>" +
          "<label>Capacidade de projeto da usina (t/dia)</label><input type='number' min='1' step='1' id='na-qp' value='" + esc(E.q_proj || Math.max(1, Math.round(t * 1.2))) + "'>" +
          "<p class='nota'>Os estabelecimentos do OpenStreetMap entram com tamanho padrão (escola 550 alunos, creche 130, hospital 50 leitos ou o nº de leitos do mapa, clínica 15, supermercado 40 kg/dia…). Ajuste os que você conhece. Refeitórios industriais não constam no mapa: marque-os à mão.</p>";
        dica("Clique no mapa para marcar um gerador (" + TIPOS[E.tipoGer].nome.toLowerCase() + ")");
      } else if (k === "locais") {
        h += LOCAIS.map(function (dd) {
          var v = E.locais[dd.k] != null ? E.locais[dd.k] : (dd.padrao == null ? "" : dd.padrao);
          var fa = E.auto && E.auto.fontesLocais[dd.k] && !E.alterados[dd.k] ? "<p class='nota'>" + esc(E.auto.fontesLocais[dd.k]) + "</p>" : "";
          return "<label>" + esc(dd.nome) + " (" + esc(dd.un) + ") " + tagFonte(dd.k) + "</label>" +
            "<input type='number' step='" + dd.passo + "' data-loc='" + dd.k + "' value='" + esc(v) + "'" + (dd.padrao == null ? " placeholder='cota do terreno − 1 m'" : "") + ">" + fa + "<p class='nota'>" + esc(dd.ajuda) + "</p>";
        }).join("");
        dica("");
      } else {
        var nd = LOCAIS.filter(function (dd) { return E.alterados[dd.k]; }).length, na = LOCAIS.filter(function (dd) { return !E.alterados[dd.k] && E.auto && E.auto.fontesLocais[dd.k]; }).length, A2 = E.auto;
        h += "<table>" +
          "<tr><td>Região</td><td><b>" + esc(E.nome) + "</b><br>" + esc(E.municipio) + " – " + esc(E.uf) + "</td></tr>" +
          "<tr><td>Terreno</td><td>" + fmt(areaHa(), 2) + " ha · " + E.terreno.length + " vértices</td></tr>" +
          "<tr><td>Via de acesso</td><td>" + esc(E.viaFonte) + "</td></tr>" +
          "<tr><td>Lotes</td><td>usina " + E.dimU.w + " × " + E.dimU.h + " m · eletroposto " + E.dimE.w + " × " + E.dimE.h + " m</td></tr>" +
          "<tr><td>Rede elétrica</td><td>" + (E.rede ? esc(E.redeFonte || "marcada") : "<span class='tag pad'>padrão</span> junto à via") + "</td></tr>" +
          "<tr><td>Cursos d'água</td><td>" + ((A2 ? A2.rios.length : 0) + (E.rio.linha.length > 1 ? 1 : 0)) + " com faixa de APP" + (E.rio.q95 ? " · Q95 " + esc(E.rio.q95) + " m³/s" : " <span class='tag pad'>sem vazão</span>") + "</td></tr>" +
          "<tr><td>Residências vizinhas</td><td>" + (A2 && A2.resid.length ? A2.resid.length + " áreas/quadras do OSM" : "<span class='tag pad'>não informado</span>") + "</td></tr>" +
          "<tr><td>Geradores</td><td>" + E.geradores.length + " · " + fmt(totalTd(), 2) + " t/dia · capacidade " + (E.q_proj || Math.max(1, Math.round(totalTd() * 1.2))) + " t/dia</td></tr>" +
          "<tr><td>Dados locais</td><td>" + na + " automático(s), " + nd + " digitado(s), " + (LOCAIS.length - na - nd) + " no padrão</td></tr></table>" +
          "<p class='nota'><b>Sem dados automáticos ainda:</b> mangue, nascentes, campo salino, uso do solo e áreas protegidas (multicritério neutro nesses critérios), vazões dos rios, sondagem do solo e rotas pelas ruas. As regras de água e licenciamento de cada estado são a Fase 3.</p>" +
          "<p class='nota'>Os textos do relatório e a apresentação guiada ainda descrevem o estudo de caso de Santa Cruz e ficam com aviso ou ocultos nesta região. A maquete 3D é montada para esta região, com o cenário aberto.</p>" +
          "<p id='na-msg'></p>";
        dica("");
      }
      $("#na-corpo").innerHTML = h;
      $("#na-volta").disabled = passo === 0;
      $("#na-segue").textContent = passo === PASSOS.length - 1 ? "Criar região" : k === "busca" && !E.auto ? "Pular" : "Avançar";
      ligar();
    }
    function iniciarBusca() {
      if (E.buscando) return;
      E.buscando = true; E.st = {}; render();
      buscar(E.terreno, Math.max(1, Math.min(30, +E.raio || 10)), function (id, t, ok) { E.st[id] = { t: t, ok: ok }; if (PK() === "busca") render(); })
        .then(function (A) {
          E.auto = A; E.buscando = false;
          E.gerAuto = false; E.locAuto = false; E.geradores = E.geradores.filter(function (g) { return g.fonte !== "osm"; });
          if (E.viaFonte.indexOf("automático") === 0) E.via = [];
          desenhar(); if (PK() === "busca") render();
        });
    }
    function ligar() {
      var on = function (s, ev, fn) { var el = $(s); if (el) el[ev] = fn; };
      on("#na-nome", "oninput", function () { E.nome = this.value; });
      on("#na-mun", "oninput", function () { E.municipio = this.value; });
      on("#na-uf", "onchange", function () { E.uf = this.value; });
      var buscarEnd = function () {
        var q = $("#na-q").value.trim(); if (!q) return;
        var ul = $("#na-sug"); ul.hidden = false; ul.innerHTML = "<li>Buscando…</li>";
        fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=br&limit=6&accept-language=pt-BR&addressdetails=1&q=" + encodeURIComponent(q))
          .then(function (r) { return r.json(); }).then(function (lst) {
            if (!lst.length) { ul.innerHTML = "<li>Nada encontrado.</li>"; return; }
            ul.innerHTML = lst.map(function (r, i) { return "<li data-i='" + i + "'>" + esc(r.display_name) + "</li>"; }).join("");
            Array.prototype.forEach.call(ul.children, function (li) {
              li.onclick = function () {
                var r = lst[+li.dataset.i], a = r.address || {};
                if (r.boundingbox) map.fitBounds([[+r.boundingbox[0], +r.boundingbox[2]], [+r.boundingbox[1], +r.boundingbox[3]]], { maxZoom: 17 });
                else map.setView([+r.lat, +r.lon], 16);
                if (!E.municipio) E.municipio = a.city || a.town || a.municipality || a.village || "";
                var uf = (a["ISO3166-2-lvl4"] || "").replace("BR-", ""); if (!E.uf && UFS.indexOf(uf) >= 0) E.uf = uf;
                if (!E.nome) E.nome = (a.suburb || a.neighbourhood || a.city_district || E.municipio || "").trim();
                ul.hidden = true; render();
              };
            });
          }).catch(function () { ul.innerHTML = "<li class='erro'>A busca não respondeu. Navegue pelo mapa.</li>"; });
      };
      on("#na-buscar", "onclick", buscarEnd);
      on("#na-q", "onkeydown", function (ev) { if (ev.key === "Enter") buscarEnd(); });
      on("#na-desf", "onclick", function () { if (PK() === "terreno") E.terreno.pop(); else { if (E.viaFonte !== "desenhado") { E.via = []; E.viaFonte = "desenhado"; } E.via.pop(); } desenhar(); render(); });
      on("#na-limpa", "onclick", function () { if (PK() === "terreno") E.terreno = []; else { E.via = []; E.viaFonte = "desenhado"; } desenhar(); render(); });
      on("#na-raio", "onchange", function () { E.raio = Math.max(1, Math.min(30, +this.value || 10)); });
      on("#na-busque", "onclick", iniciarBusca);
      on("#na-mu", "onclick", function () { E.modoLote = "usina"; render(); });
      on("#na-me", "onclick", function () { E.modoLote = "eletro"; render(); });
      [["u", "dimU"], ["e", "dimE"]].forEach(function (z) {
        on("#na-" + z[0] + "w", "onchange", function () { E[z[1]].w = Math.max(10, +this.value || 10); desenhar(); });
        on("#na-" + z[0] + "h", "onchange", function () { E[z[1]].h = Math.max(10, +this.value || 10); desenhar(); });
      });
      on("#na-mr", "onclick", function () { E.modoInfra = "rede"; render(); });
      on("#na-mrio", "onclick", function () { E.modoInfra = "rio"; render(); });
      on("#na-limpar", "onclick", function () { if (E.modoInfra === "rede") { E.rede = null; E.redeFonte = ""; } else E.rio.linha = []; desenhar(); render(); });
      on("#na-rion", "oninput", function () { E.rio.nome = this.value; });
      on("#na-q95", "oninput", function () { E.rio.q95 = this.value; });
      on("#na-q710", "oninput", function () { E.rio.q710 = this.value; });
      on("#na-tipo", "onchange", function () { E.tipoGer = this.value; dica("Clique no mapa para marcar um gerador (" + TIPOS[E.tipoGer].nome.toLowerCase() + ")"); });
      on("#na-qp", "oninput", function () { E.q_proj = this.value; });
      box.querySelectorAll("[data-gn]").forEach(function (el) { el.oninput = function () { E.geradores[+el.dataset.gn].nome = el.value; }; });
      box.querySelectorAll("[data-gq]").forEach(function (el) { el.onchange = function () { E.geradores[+el.dataset.gq].qtd = Math.max(0, +el.value || 0); desenhar(); render(); }; });
      box.querySelectorAll("[data-gx]").forEach(function (el) { el.onclick = function () { E.geradores.splice(+el.dataset.gx, 1); desenhar(); render(); }; });
      box.querySelectorAll("[data-gtipo]").forEach(function (el) { el.onclick = function () { E.geradores = E.geradores.filter(function (g) { return g.tipo !== el.dataset.gtipo; }); desenhar(); render(); }; });
      box.querySelectorAll("[data-loc]").forEach(function (el) {
        el.oninput = function () { E.locais[el.dataset.loc] = el.value; E.alterados[el.dataset.loc] = true; };
        el.onchange = function () { render(); };
      });
    }
    $("#na-volta").onclick = function () { if (passo > 0) { passo--; desenhar(); render(); } };
    $("#na-segue").onclick = function () {
      var m = valido(); if (m) { alert(m); return; }
      if (PK() === "terreno" && E.terreno.length >= 3) map.fitBounds(E.terreno, { padding: [60, 60], maxZoom: 18 });
      if (passo < PASSOS.length - 1) {
        passo++; sugerir(PK()); desenhar(); render();
        if (PK() === "busca" && !E.auto && !E.buscando) iniciarBusca();
        return;
      }
      criar();
    };
    function criar() {
      var msg = $("#na-msg");
      try {
        var ent = { nome: E.nome.trim(), municipio: E.municipio.trim(), uf: E.uf, terreno: E.terreno, via: E.via, viaFonte: E.viaFonte, viaNome: E.viaFonte === "desenhado" ? "" : E.viaNome,
          usina: { lat: E.usina.lat, lon: E.usina.lon, w: E.dimU.w, h: E.dimU.h }, eletro: { lat: E.eletro.lat, lon: E.eletro.lon, w: E.dimE.w, h: E.dimE.h },
          rede: E.rede, redeFonte: E.redeFonte, rio: E.rio, geradores: E.geradores, q_proj: E.q_proj, locais: E.locais, alterados: E.alterados, auto: E.auto };
        var p = montar(ent);
        if (!salvar(p)) { msg.innerHTML = "<span class='erro'>Não coube no armazenamento do navegador. O pacote foi baixado: apague regiões antigas e importe-o pelo seletor de região.</span>"; baixar("regiao-" + p.regiao.id + ".json", JSON.stringify(p)); return; }
        ir(p.regiao.id);
      } catch (e) { msg.innerHTML = "<span class='erro'>Erro ao montar a região: " + esc(e.message) + "</span>"; }
    }
    desenhar(); render();
  }

  // ------------------------------------------------------------------ qualidade dos dados (topo, regiões criadas)
  var ROT_FONTES = { terreno: "Terreno", via: "Via de acesso", lotes: "Usina e eletroposto", rede: "Rede elétrica", rio: "Cursos d'água", geradores: "Geradores",
    multicriterio: "Multicritério", solo: "Perfil do solo", residencias: "Residências vizinhas" };
  function qualidade() {
    var R = root.REGIAO; if (!R || !R.fontes) return;
    var sub = document.getElementById("subtitulo-regiao"); if (!sub) return;
    var f = R.fontes, ks = Object.keys(f), pad = ks.filter(function (k) { return /padrão|não informad|neutro/.test(f[k]); }).length;
    var b = document.createElement("button"); b.className = "qualidade-dados"; b.type = "button";
    b.textContent = "dados: " + (ks.length - pad) + " de " + ks.length + " informados";
    b.title = "Ver de onde vem cada dado desta região";
    b.style.cssText = "margin-left:8px;font-size:11.5px;padding:1px 8px;border-radius:10px;border:1px solid rgba(255,255,255,.5);background:rgba(255,255,255,.15);color:#fff;cursor:pointer;min-height:0";
    b.onclick = function () {
      var nomeL = {}; LOCAIS.forEach(function (d) { nomeL[d.k] = d.nome; });
      var linhas = ks.map(function (k) {
        var v = f[k], ruim = /padrão|não informad|neutro/.test(v);
        return "<tr><td style='padding:4px 8px'>" + esc(ROT_FONTES[k] || nomeL[k] || k) + "</td><td style='padding:4px 8px;color:" + (ruim ? "#8a5200" : "#1a7f37") + "'>" + esc(v) + "</td></tr>";
      }).join("");
      var html = "<p>Região criada no assistente em " + esc(R.criado_em || "") + ". Os itens em laranja usam valor-padrão ou ainda não têm dados: os resultados que dependem deles são preliminares.</p>" +
        "<table style='border-collapse:collapse'>" + linhas + "</table>" +
        ((R.atribuicao || []).length ? "<p class='nota'>Fontes abertas usadas: " + R.atribuicao.map(esc).join(" · ") + ".</p>" : "") +
        "<p class='nota'>Para corrigir um valor, mude-o na aba correspondente e salve como cenário. Para levar a região a outro computador, use <i>Baixar o pacote desta região</i> no seletor de região.</p>";
      if (root.APP && root.APP.dialogo) root.APP.dialogo("Origem dos dados – " + esc(R.nome), html, [["Fechar", null]]);
      else alert(html.replace(/<[^>]+>/g, " "));
    };
    sub.appendChild(b);
  }

  root.REGLOCAL = { listar: listar, obter: obter, salvar: salvar, apagar: apagar, montar: montar, buscar: buscar, assistente: assistente, seletor: seletor,
    qualidade: qualidade, importar: importar, exportar: exportar, TIPOS: TIPOS, LOCAIS: LOCAIS };
})(window);
