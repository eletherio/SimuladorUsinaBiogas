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
               geradores: [{ nome, tipo, qtd, lat, lon }], q_proj, locais: { chave: valor }, alterados: { chave: true } } */
  function montar(e) {
    var lat0 = e.terreno.reduce(function (s, p) { return s + p[0]; }, 0) / e.terreno.length;
    var lon0 = e.terreno.reduce(function (s, p) { return s + p[1]; }, 0) / e.terreno.length;
    var fuso = fusoDe(lon0), hem = lat0 < 0 ? "S" : "N", G = root.GEO_CRIAR(fuso, hem);
    var U = function (p) { var u = G.toUTM(p[0], p[1]); return [Math.round(u[0] * 10) / 10, Math.round(u[1] * 10) / 10]; };
    var aoi = e.terreno.map(U); aoi.push(aoi[0].slice());
    var via = e.via.map(U), cU = U([e.usina.lat, e.usina.lon]), cE = U([e.eletro.lat, e.eletro.lon]);
    var entE = pertoLinha(cE, via).p, entU = pertoLinha(cU, via).p;
    var r1 = function (q) { return [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]; };
    var ent = r1(entE); entU = r1(entU);   // ent: entrada do eletroposto (carros); entU: entrada dos caminhões da usina
    var dirE = [cE[0] - ent[0], cE[1] - ent[1]], LdE = Math.hypot(dirE[0], dirE[1]) || 1;
    var passo = [Math.round((ent[0] + 15 * dirE[0] / LdE) * 10) / 10, Math.round((ent[1] + 15 * dirE[1] / LdE) * 10) / 10];
    var fu = { cx: cU[0], cy: cU[1], w: +e.usina.w || 160, h: +e.usina.h || 120, ang: Math.round(angFrente(cU, entU) * 10) / 10, espelho: false };
    var fe = { cx: cE[0], cy: cE[1], w: +e.eletro.w || 30, h: +e.eletro.h || 40, ang: Math.round(angFrente(cE, ent) * 10) / 10, espelho: false };
    var rede = e.rede ? U(e.rede) : ent.slice();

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

    // grade do multicritério (0,0001°): fora da área = 255; dentro: neutro, P2/P3 pela distância à via e à rede
    var la = e.terreno.map(function (p) { return p[0]; }), lo = e.terreno.map(function (p) { return p[1]; });
    var mg = 0.004, dx = 0.0001;
    var lonA = Math.min.apply(null, lo) - mg, lonB = Math.max.apply(null, lo) + mg, latA = Math.min.apply(null, la) - mg, latB = Math.max.apply(null, la) + mg;
    var nc = Math.ceil((lonB - lonA) / dx), nr = Math.ceil((latB - latA) / dx), N = nc * nr;
    var dentro = new Uint8Array(N), p2 = new Uint8Array(N), p3 = new Uint8Array(N);
    for (var r = 0; r < nr; r++) for (var c = 0; c < nc; c++) {
      var i = r * nc + c, u = U([latB - (r + 0.5) * dx, lonA + (c + 0.5) * dx]);
      if (!pip(u, aoi)) { dentro[i] = 0; continue; }
      dentro[i] = 1;
      var dv = pertoLinha(u, via).d, dr = Math.hypot(u[0] - rede[0], u[1] - rede[1]);
      p2[i] = dv < 200 ? 9 : dv < 500 ? 7 : dv < 1000 ? 5 : 3;
      p3[i] = dr < 300 ? 9 : dr < 1000 ? 7 : dr < 3000 ? 5 : 3;
    }
    var camada = function (v) { var a = new Uint8Array(N); for (var k = 0; k < N; k++) a[k] = dentro[k] ? (typeof v === "number" ? v : v[k]) : 255; return rle(a); };
    var grade = { lon0: lonA, lat1: latB, dx: dx, dy: dx, nc: nc, nr: nr, rle: {
      A1_mangue: camada(9), A2_campo_salino: camada(9), A3_app_nascente: camada(9), A4_app_cursos_dagua: camada(9), A5_uso_cobertura: camada(9),
      A6_elevacao: camada(9), P1_receptores: camada(0), P2_acesso_viario: camada(p2), P3_rede_eletrica: camada(p3), P5_logistica: camada(7), aptidao_python: camada(9) } };

    // eixo do curso d'água (captação): pontos a cada 10 m em blocos de 500 m, como no estudo de caso
    var eixo = [];
    if (e.rio && e.rio.linha && e.rio.linha.length > 1) {
      var blocos = {}, lr = e.rio.linha.map(U);
      for (var s = 1; s < lr.length; s++) {
        var a = lr[s - 1], b = lr[s], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 10));
        for (var k = 0; k <= n; k++) {
          var x = Math.round(a[0] + (b[0] - a[0]) * k / n), y = Math.round(a[1] + (b[1] - a[1]) * k / n), key = Math.floor(x / 500) + "," + Math.floor(y / 500);
          (blocos[key] || (blocos[key] = [])).push([x, y]);
        }
      }
      Object.keys(blocos).forEach(function (key) { var bk = key.split(","); eixo.push([+bk[0], +bk[1], blocos[key]]); });
    }

    var vazio = function () { return { type: "FeatureCollection", features: [] }; };
    var dados = {
      aoi: [aoi], aoi_ha: area(aoi) / 1e4, geradores: gs, setores: ["Setor 1 – " + (e.municipio || e.nome)],
      params_geradores: pg, params_processo: JSON.parse(JSON.stringify(PROCESSO)),
      frame_usina: fu, frame_eletroposto: fe, acesso_usina: [entU, [fu.cx, fu.cy]], passagem: [ent, passo],
      residencial: [], vias: [via], avenida: [via], rede_eletrica_pts: [rede], rede_eletrica_linhas: [],
      gj: { mangue: vazio(), campo_salino: vazio(), app_drenagem: vazio(), residencial: vazio(), rotas_python: vazio() },
      grade: grade, pesos: JSON.parse(JSON.stringify(PESOS)), nomes_criterios: NOMES_CRIT, cenarios_pesos: JSON.parse(JSON.stringify(CEN_PESOS)),
      ref: { q_proj: +e.q_proj || Math.max(1, Math.round(total * 1.2)), total_t_d: total },
      eixo_canal: eixo, cessao: [], cessao_info: null, residencial_viz: []
    };

    var L_ = e.locais || {}, alt = e.alterados || {}, v = function (k, pad) { return L_[k] == null || L_[k] === "" ? pad : +L_[k]; };
    var cota = v("cota_m", 10), na = L_.na_cheia_m == null || L_.na_cheia_m === "" ? cota - 1 : +L_.na_cheia_m;
    var fontes = {};
    LOCAIS.forEach(function (d) { fontes[d.k] = alt[d.k] ? "digitado" : "padrão"; });
    fontes.terreno = "desenhado"; fontes.via = "desenhado"; fontes.lotes = "desenhado";
    fontes.rede = e.rede ? "marcado no mapa" : "padrão (rede junto à via)";
    fontes.rio = eixo.length ? "desenhado" : "não informado";
    fontes.geradores = gs.length + " marcado(s) no mapa";
    fontes.multicriterio = "neutro: sem dados ambientais (mangue, APP, uso do solo, elevação)";
    fontes.solo = "padrão: perfil genérico, substituir por sondagem SPT";
    fontes.residencias = "não informado";

    var id = "local-" + slug(e.nome) + "-" + Math.random().toString(36).slice(2, 6);
    var regiao = {
      _descricao: "Pacote de região criado no assistente do simulador.",
      id: id, versao: 1, nome: e.nome, nome_compacto: e.nome, nome_curto: e.municipio || e.nome, municipio: e.municipio || e.nome, uf: e.uf || "",
      local_documento: e.municipio || e.nome, criado_em: new Date().toISOString().slice(0, 10),
      origem: "Criada pelo visitante no assistente \"Nova região\" (dados desenhados e digitados).",
      estudo_de_caso: false, armazenamento_legado: false,
      utm: { fuso: fuso, hemisferio: hem, rotulo: "UTM " + fuso + hem },
      mapa: { centro: [Math.round(lat0 * 1e6) / 1e6, Math.round(lon0 * 1e6) / 1e6], zoom: 16 },
      arquivos: { dados: "dados.json", rotas_viarias: "rotas_viarias.json" },
      setores_curtos: [e.municipio || e.nome], base_mapa: null, fontes: fontes,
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
    var ll = function (p) { var q = G.toLatLon(p[0], p[1]); return [q[0], q[1]]; };
    return { formato: "biogas-regiao-v1", regiao: regiao, dados: dados,
      rotas: { fonte: "região criada no assistente: sem trajetos pela rede viária (as distâncias usam linha reta × fator de rede)", origem_utm: [fu.cx, fu.cy], setores: [] },
      _ll: ll };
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
    { t: "Local", d: "Dê um nome à região e encontre o lugar no mapa." },
    { t: "Terreno", d: "Clique no mapa para desenhar o contorno do terreno disponível (no mínimo 3 pontos)." },
    { t: "Via de acesso", d: "Clique ao longo da rua ou estrada pública que dá acesso ao terreno (no mínimo 2 pontos)." },
    { t: "Usina e eletroposto", d: "Escolha o lote e clique no mapa para posicioná-lo. A frente de cada lote fica voltada para a via." },
    { t: "Energia e água", d: "Opcional: marque o ponto da rede elétrica de média tensão e desenhe o curso d'água mais próximo." },
    { t: "Geradores de resíduo", d: "Marque no mapa as escolas, hospitais, refeitórios e comércios que vão mandar resíduo orgânico." },
    { t: "Dados locais", d: "Confira os valores do local. O que você não mudar fica marcado como padrão e aparece assim no simulador." },
    { t: "Revisão", d: "Confira o resumo e crie a região." }
  ];
  var UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(v, d) { return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }

  function estilo() {
    if (document.getElementById("na-estilo")) return;
    var st = document.createElement("style"); st.id = "na-estilo";
    st.textContent = [
      "#na{position:fixed;inset:0;z-index:5000;background:#fff;display:flex;font:14px 'Segoe UI',Arial,sans-serif;color:#0b0b0b}",
      "#na .na-lado{width:380px;max-width:42vw;display:flex;flex-direction:column;border-right:1px solid #dcdbd6;background:#fcfcfb}",
      "#na .na-topo{background:#1f5c47;color:#fff;padding:12px 16px}#na .na-topo h2{margin:0;font-size:17px}#na .na-topo p{margin:2px 0 0;opacity:.85;font-size:12.5px}",
      "#na .na-passos{display:flex;gap:4px;padding:10px 16px 0;flex-wrap:wrap}#na .na-passos i{flex:1;min-width:24px;height:5px;border-radius:3px;background:#dcdbd6}#na .na-passos i.f{background:#1f5c47}",
      "#na .na-corpo{flex:1;overflow:auto;padding:12px 16px}#na h3{margin:4px 0 4px;font-size:15px}#na .na-d{color:#52514e;margin:0 0 12px}",
      "#na label{display:block;margin:8px 0 3px;font-weight:600;font-size:12.5px}#na input,#na select{width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #c9c8c2;border-radius:6px;font:inherit}",
      "#na .na-l{display:flex;gap:6px;align-items:center}#na .na-l>*{flex:1}#na button{font:inherit;padding:7px 12px;border-radius:7px;border:1px solid #1f5c47;background:#1f5c47;color:#fff;cursor:pointer}",
      "#na button.sec{background:#fff;color:#1f5c47}#na button.lig{outline:3px solid #eda100}#na button:disabled{opacity:.45;cursor:default}",
      "#na .na-pe{display:flex;gap:8px;padding:12px 16px;border-top:1px solid #dcdbd6}#na .na-pe .esp{flex:1}",
      "#na .na-mapa{flex:1;position:relative}#na #na-map{position:absolute;inset:0}#na .na-dica{position:absolute;z-index:500;left:50%;transform:translateX(-50%);top:10px;background:rgba(11,11,11,.78);color:#fff;padding:6px 12px;border-radius:16px;font-size:13px;pointer-events:none}",
      "#na .na-res{list-style:none;padding:0;margin:8px 0}#na .na-res li{padding:6px 8px;border:1px solid #e3e2dd;border-radius:6px;margin-bottom:5px;display:flex;gap:6px;align-items:center}",
      "#na .na-res li span{flex:1}#na .na-res li button{padding:2px 8px}#na .nota{color:#7a7974;font-size:12px;margin:4px 0}#na .tag{font-size:11px;padding:1px 6px;border-radius:8px;background:#e6efeb;color:#1f5c47;margin-left:4px}",
      "#na .tag.pad{background:#fff2db;color:#8a5200}#na .na-busca{position:relative}#na .na-sug{list-style:none;margin:2px 0 0;padding:0;border:1px solid #dcdbd6;border-radius:6px;max-height:180px;overflow:auto}",
      "#na .na-sug li{padding:6px 8px;cursor:pointer;border-bottom:1px solid #eee}#na .na-sug li:hover{background:#e6efeb}#na table{border-collapse:collapse;width:100%;font-size:12.5px}#na td{padding:4px;border-bottom:1px solid #eee;vertical-align:top}",
      "#na .erro{color:#c62828}@media (max-width:760px){#na{flex-direction:column-reverse}#na .na-lado{width:auto;max-width:none;height:55vh}#na .na-mapa{min-height:45vh}}"
    ].join("\n");
    document.head.appendChild(st);
  }

  function assistente() {
    if (!root.L) { alert("O mapa não carregou; verifique a conexão."); return; }
    estilo();
    var E = { nome: "", municipio: "", uf: "", terreno: [], via: [], usina: null, eletro: null, rede: null, rio: { linha: [], nome: "", q95: "", q710: "" },
      geradores: [], q_proj: "", locais: {}, alterados: {}, tipoGer: "escola", modoLote: "usina", modoInfra: "rede", dimU: { w: 160, h: 120 }, dimE: { w: 30, h: 40 } };
    var passo = 0;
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
    var rotulos = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 20, maxNativeZoom: 19 });
    rotulos.addTo(map);
    var cam = L.layerGroup().addTo(map);
    setTimeout(function () { map.invalidateSize(); }, 50);

    var $ = function (s) { return box.querySelector(s); };
    function dica(t) { var d = $("#na-dica"); d.textContent = t || ""; d.style.display = t ? "block" : "none"; }
    function sair() { map.remove(); box.remove(); document.body.style.overflow = ""; }
    $("#na-sair").onclick = function () { if (!E.terreno.length || confirm("Sair sem criar a região?")) sair(); };

    // ---- desenho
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
    function entradaLL(c) {
      if (!c || E.via.length < 2) return null;
      var best = null, dmin = Infinity, k = Math.cos(c.lat * Math.PI / 180);
      for (var i = 1; i < E.via.length; i++) {
        var a = [E.via[i - 1][1] * k, E.via[i - 1][0]], b = [E.via[i][1] * k, E.via[i][0]], q = pertoSeg([c.lon * k, c.lat], a, b), d = Math.hypot(q[0] - c.lon * k, q[1] - c.lat);
        if (d < dmin) { dmin = d; best = [q[1], q[0] / k]; }
      }
      return best;
    }
    function desenhar() {
      cam.clearLayers();
      if (E.terreno.length) {
        (E.terreno.length > 2 ? L.polygon(E.terreno, { color: "#ffd54a", weight: 2.5, fillOpacity: 0.12 }) : L.polyline(E.terreno, { color: "#ffd54a", weight: 2.5 })).addTo(cam);
        E.terreno.forEach(function (p) { L.circleMarker(p, { radius: 4, color: "#ffd54a", fillOpacity: 1 }).addTo(cam); });
      }
      if (E.via.length) { L.polyline(E.via, { color: "#ffffff", weight: 6, opacity: 0.9 }).addTo(cam); L.polyline(E.via, { color: "#555", weight: 3, dashArray: "8 6" }).addTo(cam); }
      [["usina", E.dimU, "#c0392b", "Usina"], ["eletro", E.dimE, "#2a78d6", "Eletroposto"]].forEach(function (z) {
        var c = E[z[0]]; if (!c) return;
        var r = retangulo(c, z[1], entradaLL(c));
        L.polygon(r, { color: z[2], weight: 2, fillOpacity: 0.35 }).bindTooltip(z[3], { permanent: true, direction: "center", className: "" }).addTo(cam);
      });
      if (E.rede) L.circleMarker(E.rede, { radius: 7, color: "#eda100", fillColor: "#eda100", fillOpacity: 1 }).bindTooltip("Rede MT").addTo(cam);
      if (E.rio.linha.length) L.polyline(E.rio.linha, { color: "#2fa8ff", weight: 4 }).bindTooltip(E.rio.nome || "Curso d'água").addTo(cam);
      E.geradores.forEach(function (g, i) {
        L.circleMarker([g.lat, g.lon], { radius: 6, color: "#fff", weight: 2, fillColor: "#1baf7a", fillOpacity: 1 })
          .bindTooltip((i + 1) + ". " + esc(g.nome) + " · " + fmt(kgDia(g), 0) + " kg/dia").addTo(cam);
      });
    }
    map.on("click", function (ev) {
      var p = [Math.round(ev.latlng.lat * 1e6) / 1e6, Math.round(ev.latlng.lng * 1e6) / 1e6];
      if (passo === 1) E.terreno.push(p);
      else if (passo === 2) E.via.push(p);
      else if (passo === 3) { var d = E.modoLote === "usina" ? "usina" : "eletro"; E[d] = { lat: p[0], lon: p[1] }; if (d === "usina" && !E.eletro) E.modoLote = "eletro"; }
      else if (passo === 4) { if (E.modoInfra === "rede") E.rede = p; else E.rio.linha.push(p); }
      else if (passo === 5) { var t = TIPOS[E.tipoGer]; E.geradores.push({ nome: t.nome + " " + (E.geradores.length + 1), tipo: E.tipoGer, qtd: t.padrao, lat: p[0], lon: p[1] }); }
      else return;
      desenhar(); render();
    });

    // ---- painéis
    function areaHa() {
      if (E.terreno.length < 3) return 0;
      var G = root.GEO_CRIAR(fusoDe(E.terreno[0][1]), E.terreno[0][0] < 0 ? "S" : "N");
      return area(E.terreno.map(function (p) { return G.toUTM(p[0], p[1]); })) / 1e4;
    }
    function kmVia() {
      var s = 0; for (var i = 1; i < E.via.length; i++) s += map.distance(E.via[i - 1], E.via[i]); return s / 1000;
    }
    function dentroTerreno(c) {
      if (!c || E.terreno.length < 3) return false;
      return pip([c.lon, c.lat], E.terreno.map(function (p) { return [p[1], p[0]]; }));
    }
    function totalTd() { return E.geradores.reduce(function (s, g) { return s + kgDia(g); }, 0) / 1000; }
    function valido() {
      if (passo === 0) return E.nome.trim() && E.municipio.trim() && E.uf ? "" : "Preencha nome, município e UF.";
      if (passo === 1) return E.terreno.length >= 3 ? "" : "Marque pelo menos 3 pontos do contorno.";
      if (passo === 2) return E.via.length >= 2 ? "" : "Marque pelo menos 2 pontos da via.";
      if (passo === 3) return E.usina && E.eletro ? "" : "Posicione a usina e o eletroposto.";
      if (passo === 5) return E.geradores.length ? "" : "Marque pelo menos um gerador.";
      return "";
    }
    function render() {
      $("#na-passos").innerHTML = PASSOS.map(function (p, i) { return "<i class='" + (i <= passo ? "f" : "") + "' title='" + esc(p.t) + "'></i>"; }).join("");
      var h = "<h3>" + (passo + 1) + ". " + esc(PASSOS[passo].t) + "</h3><p class='na-d'>" + esc(PASSOS[passo].d) + "</p>";
      if (passo === 0) {
        h += "<label>Nome da região</label><input id='na-nome' placeholder='ex.: Distrito Industrial de Anápolis' value='" + esc(E.nome) + "'>" +
          "<div class='na-l'><div><label>Município</label><input id='na-mun' value='" + esc(E.municipio) + "'></div><div style='flex:0 0 80px'><label>UF</label><select id='na-uf'><option value=''>–</option>" +
          UFS.map(function (u) { return "<option" + (u === E.uf ? " selected" : "") + ">" + u + "</option>"; }).join("") + "</select></div></div>" +
          "<label>Buscar endereço ou lugar</label><div class='na-busca'><div class='na-l'><input id='na-q' placeholder='rua, bairro ou cidade'><button id='na-buscar' style='flex:0 0 auto'>Buscar</button></div><ul class='na-sug' id='na-sug' hidden></ul></div>" +
          "<p class='nota'>A busca usa o OpenStreetMap (Nominatim). Você também pode arrastar e dar zoom no mapa até achar o terreno.</p>";
        dica("Encontre o terreno no mapa");
      } else if (passo === 1) {
        var ha = areaHa();
        h += "<p><b>" + E.terreno.length + "</b> ponto(s) · área <b>" + fmt(ha, 2) + " ha</b></p>" +
          "<div class='na-l'><button class='sec' id='na-desf'>Desfazer ponto</button><button class='sec' id='na-limpa'>Limpar</button></div>" +
          (ha && ha < 2.5 ? "<p class='nota erro'>A usina-padrão (160 × 120 m) e o eletroposto ocupam cerca de 2 ha: o terreno parece pequeno.</p>" : "") +
          "<p class='nota'>O terreno é a área disponível para implantar a usina e o eletroposto, como a área oficial do estudo de caso.</p>";
        dica("Clique para marcar os cantos do terreno");
      } else if (passo === 2) {
        h += "<p><b>" + E.via.length + "</b> ponto(s) · " + fmt(kmVia(), 2) + " km</p><div class='na-l'><button class='sec' id='na-desf'>Desfazer ponto</button><button class='sec' id='na-limpa'>Limpar</button></div>" +
          "<p class='nota'>A via define o ponto de entrada (o ponto da via mais perto dos lotes), o acesso viário do multicritério e, se você não marcar a rede elétrica, o ponto de conexão.</p>";
        dica("Clique ao longo da via pública");
      } else if (passo === 3) {
        var d = function (k, dim) {
          return "<div class='na-l'><div><label>Largura (m)</label><input type='number' min='10' step='5' id='na-" + k + "w' value='" + dim.w + "'></div><div><label>Profundidade (m)</label><input type='number' min='10' step='5' id='na-" + k + "h' value='" + dim.h + "'></div></div>";
        };
        h += "<div class='na-l'><button id='na-mu' class='" + (E.modoLote === "usina" ? "lig" : "sec") + "'>Posicionar usina</button><button id='na-me' class='" + (E.modoLote === "eletro" ? "lig" : "sec") + "'>Posicionar eletroposto</button></div>" +
          "<h3 style='margin-top:12px'>Usina" + (E.usina ? (dentroTerreno(E.usina) ? " <span class='tag'>no terreno</span>" : " <span class='tag pad'>fora do terreno</span>") : "") + "</h3>" + d("u", E.dimU) +
          "<h3 style='margin-top:12px'>Eletroposto" + (E.eletro ? (dentroTerreno(E.eletro) ? " <span class='tag'>no terreno</span>" : " <span class='tag pad'>fora do terreno</span>") : "") + "</h3>" + d("e", E.dimE) +
          "<p class='nota'>Depois de criada a região, você ainda pode arrastar e girar os lotes no simulador, como em Santa Cruz.</p>";
        dica(E.modoLote === "usina" ? "Clique onde fica o centro da usina" : "Clique onde fica o centro do eletroposto");
      } else if (passo === 4) {
        h += "<div class='na-l'><button id='na-mr' class='" + (E.modoInfra === "rede" ? "lig" : "sec") + "'>Marcar rede elétrica</button><button id='na-mrio' class='" + (E.modoInfra === "rio" ? "lig" : "sec") + "'>Desenhar curso d'água</button></div>" +
          "<p>Rede MT: <b>" + (E.rede ? "marcada" : "não marcada (supõe rede junto à via)") + "</b> · curso d'água: <b>" + (E.rio.linha.length ? E.rio.linha.length + " pontos" : "não desenhado") + "</b></p>" +
          "<label>Nome do curso d'água</label><input id='na-rion' value='" + esc(E.rio.nome) + "' placeholder='ex.: Rio Meia Ponte'>" +
          "<div class='na-l'><div><label>Q95 (m³/s)</label><input type='number' step='0.01' min='0' id='na-q95' value='" + esc(E.rio.q95) + "'></div><div><label>Q7,10 (m³/s)</label><input type='number' step='0.01' min='0' id='na-q710' value='" + esc(E.rio.q710) + "'></div></div>" +
          "<div class='na-l' style='margin-top:8px'><button class='sec' id='na-limpar'>Limpar " + (E.modoInfra === "rede" ? "rede" : "curso d'água") + "</button></div>" +
          "<p class='nota'>As vazões vêm do plano de bacia ou do órgão gestor (ANA ou órgão estadual). Sem elas, a captação superficial aparece como indisponível e a água vem da rede pública.</p>";
        dica(E.modoInfra === "rede" ? "Clique no poste ou linha de média tensão mais próxima" : "Clique ao longo do curso d'água");
      } else if (passo === 5) {
        var t = totalTd();
        h += "<label>Tipo do próximo gerador</label><select id='na-tipo'>" + Object.keys(TIPOS).map(function (k) { return "<option value='" + k + "'" + (k === E.tipoGer ? " selected" : "") + ">" + TIPOS[k].nome + "</option>"; }).join("") + "</select>" +
          "<ul class='na-res'>" + E.geradores.map(function (g, i) {
            return "<li><span><input data-gn='" + i + "' value='" + esc(g.nome) + "' style='margin-bottom:4px'><span class='na-l'><input type='number' min='0' data-gq='" + i + "' value='" + g.qtd + "'><small style='flex:0 0 auto'>" + TIPOS[g.tipo].un + " · " + fmt(kgDia(g), 0) + " kg/dia</small></span></span><button class='sec' data-gx='" + i + "'>✕</button></li>";
          }).join("") + "</ul>" +
          "<p>Total: <b>" + fmt(t, 2) + " t/dia</b> (média anual)</p>" +
          "<label>Capacidade de projeto da usina (t/dia)</label><input type='number' min='1' step='1' id='na-qp' value='" + esc(E.q_proj || Math.max(1, Math.round(t * 1.2))) + "'>" +
          "<p class='nota'>Taxas de geração do estudo de caso: escola 0,05 kg/aluno·dia letivo; creche 0,09; hospital 1 kg/leito·dia; refeitório 0,12 kg/refeição; comércio com adesão de 50 %. Você ajusta tudo depois na aba 2.</p>";
        dica("Clique no mapa para marcar um gerador (" + TIPOS[E.tipoGer].nome.toLowerCase() + ")");
      } else if (passo === 6) {
        h += LOCAIS.map(function (d) {
          var v = E.locais[d.k] != null ? E.locais[d.k] : (d.padrao == null ? "" : d.padrao);
          return "<label>" + esc(d.nome) + " (" + esc(d.un) + ") " + (E.alterados[d.k] ? "<span class='tag'>digitado</span>" : "<span class='tag pad'>padrão</span>") + "</label>" +
            "<input type='number' step='" + d.passo + "' data-loc='" + d.k + "' value='" + esc(v) + "'" + (d.padrao == null ? " placeholder='cota do terreno − 1 m'" : "") + "><p class='nota'>" + esc(d.ajuda) + "</p>";
        }).join("");
        dica("");
      } else {
        var nd = LOCAIS.filter(function (d) { return E.alterados[d.k]; }).length;
        h += "<table>" +
          "<tr><td>Região</td><td><b>" + esc(E.nome) + "</b><br>" + esc(E.municipio) + " – " + esc(E.uf) + "</td></tr>" +
          "<tr><td>Terreno</td><td>" + fmt(areaHa(), 2) + " ha · " + E.terreno.length + " vértices</td></tr>" +
          "<tr><td>Via de acesso</td><td>" + fmt(kmVia(), 2) + " km desenhados</td></tr>" +
          "<tr><td>Lotes</td><td>usina " + E.dimU.w + " × " + E.dimU.h + " m · eletroposto " + E.dimE.w + " × " + E.dimE.h + " m</td></tr>" +
          "<tr><td>Rede elétrica</td><td>" + (E.rede ? "marcada" : "<span class='tag pad'>padrão</span> junto à via") + "</td></tr>" +
          "<tr><td>Curso d'água</td><td>" + (E.rio.linha.length ? esc(E.rio.nome || "desenhado") + (E.rio.q95 ? " · Q95 " + E.rio.q95 + " m³/s" : " <span class='tag pad'>sem vazão</span>") : "<span class='tag pad'>não informado</span>") + "</td></tr>" +
          "<tr><td>Geradores</td><td>" + E.geradores.length + " · " + fmt(totalTd(), 2) + " t/dia · capacidade " + (E.q_proj || Math.max(1, Math.round(totalTd() * 1.2))) + " t/dia</td></tr>" +
          "<tr><td>Dados locais</td><td>" + nd + " de " + LOCAIS.length + " digitados; os outros ficam com o padrão</td></tr></table>" +
          "<p class='nota'><b>Ainda sem dados nesta fase:</b> restrições ambientais do multicritério (mangue, APP, uso do solo, elevação), áreas residenciais vizinhas, rotas pelas ruas e sondagem do solo. O simulador mostra esses itens como neutros ou padrão; as próximas fases vão buscá-los automaticamente.</p>" +
          "<p class='nota'>Os textos do relatório, a apresentação guiada e a maquete 3D ainda descrevem o estudo de caso de Santa Cruz e ficam ocultos ou com aviso nesta região.</p>" +
          "<p id='na-msg'></p>";
        dica("");
      }
      $("#na-corpo").innerHTML = h;
      $("#na-volta").disabled = passo === 0;
      $("#na-segue").textContent = passo === PASSOS.length - 1 ? "Criar região" : "Avançar";
      ligar();
    }
    function ligar() {
      var on = function (s, ev, fn) { var el = $(s); if (el) el[ev] = fn; };
      on("#na-nome", "oninput", function () { E.nome = this.value; });
      on("#na-mun", "oninput", function () { E.municipio = this.value; });
      on("#na-uf", "onchange", function () { E.uf = this.value; });
      var buscar = function () {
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
      on("#na-buscar", "onclick", buscar);
      on("#na-q", "onkeydown", function (ev) { if (ev.key === "Enter") buscar(); });
      on("#na-desf", "onclick", function () { (passo === 1 ? E.terreno : E.via).pop(); desenhar(); render(); });
      on("#na-limpa", "onclick", function () { if (passo === 1) E.terreno = []; else E.via = []; desenhar(); render(); });
      on("#na-mu", "onclick", function () { E.modoLote = "usina"; render(); });
      on("#na-me", "onclick", function () { E.modoLote = "eletro"; render(); });
      [["u", "dimU"], ["e", "dimE"]].forEach(function (z) {
        on("#na-" + z[0] + "w", "onchange", function () { E[z[1]].w = Math.max(10, +this.value || 10); desenhar(); });
        on("#na-" + z[0] + "h", "onchange", function () { E[z[1]].h = Math.max(10, +this.value || 10); desenhar(); });
      });
      on("#na-mr", "onclick", function () { E.modoInfra = "rede"; render(); });
      on("#na-mrio", "onclick", function () { E.modoInfra = "rio"; render(); });
      on("#na-limpar", "onclick", function () { if (E.modoInfra === "rede") E.rede = null; else E.rio.linha = []; desenhar(); render(); });
      on("#na-rion", "oninput", function () { E.rio.nome = this.value; });
      on("#na-q95", "oninput", function () { E.rio.q95 = this.value; });
      on("#na-q710", "oninput", function () { E.rio.q710 = this.value; });
      on("#na-tipo", "onchange", function () { E.tipoGer = this.value; dica("Clique no mapa para marcar um gerador (" + TIPOS[E.tipoGer].nome.toLowerCase() + ")"); });
      on("#na-qp", "oninput", function () { E.q_proj = this.value; });
      box.querySelectorAll("[data-gn]").forEach(function (el) { el.oninput = function () { E.geradores[+el.dataset.gn].nome = el.value; }; });
      box.querySelectorAll("[data-gq]").forEach(function (el) { el.onchange = function () { E.geradores[+el.dataset.gq].qtd = Math.max(0, +el.value || 0); desenhar(); render(); }; });
      box.querySelectorAll("[data-gx]").forEach(function (el) { el.onclick = function () { E.geradores.splice(+el.dataset.gx, 1); desenhar(); render(); }; });
      box.querySelectorAll("[data-loc]").forEach(function (el) {
        el.oninput = function () { E.locais[el.dataset.loc] = el.value; E.alterados[el.dataset.loc] = true; };
        el.onchange = function () { render(); };
      });
    }
    $("#na-volta").onclick = function () { if (passo > 0) { passo--; render(); } };
    $("#na-segue").onclick = function () {
      var m = valido(); if (m) { alert(m); return; }
      if (passo === 1 && E.terreno.length >= 3) map.fitBounds(E.terreno, { padding: [60, 60], maxZoom: 18 });
      if (passo < PASSOS.length - 1) { passo++; render(); return; }
      criar();
    };
    function criar() {
      var msg = $("#na-msg");
      try {
        var ent = { nome: E.nome.trim(), municipio: E.municipio.trim(), uf: E.uf, terreno: E.terreno, via: E.via,
          usina: { lat: E.usina.lat, lon: E.usina.lon, w: E.dimU.w, h: E.dimU.h }, eletro: { lat: E.eletro.lat, lon: E.eletro.lon, w: E.dimE.w, h: E.dimE.h },
          rede: E.rede, rio: E.rio.linha.length > 1 ? E.rio : null, geradores: E.geradores, q_proj: E.q_proj, locais: E.locais, alterados: E.alterados };
        var p = montar(ent); delete p._ll;
        if (!salvar(p)) { msg.innerHTML = "<span class='erro'>Não coube no armazenamento do navegador. Baixe o pacote e apague regiões antigas.</span>"; baixar("regiao-" + p.regiao.id + ".json", JSON.stringify(p)); return; }
        ir(p.regiao.id);
      } catch (e) { msg.innerHTML = "<span class='erro'>Erro ao montar a região: " + esc(e.message) + "</span>"; }
    }
    desenhar(); render();
  }

  // ------------------------------------------------------------------ qualidade dos dados (topo, regiões criadas)
  var ROT_FONTES = { terreno: "Terreno", via: "Via de acesso", lotes: "Usina e eletroposto", rede: "Rede elétrica", rio: "Curso d'água", geradores: "Geradores",
    multicriterio: "Multicritério", solo: "Perfil do solo", residencias: "Residências vizinhas" };
  function qualidade() {
    var R = root.REGIAO; if (!R || !R.fontes) return;
    var sub = document.getElementById("subtitulo-regiao"); if (!sub) return;
    var f = R.fontes, ks = Object.keys(f), pad = ks.filter(function (k) { return /padrão|não informado|neutro/.test(f[k]); }).length;
    var b = document.createElement("button"); b.className = "qualidade-dados"; b.type = "button";
    b.textContent = "dados: " + (ks.length - pad) + " de " + ks.length + " informados";
    b.title = "Ver de onde vem cada dado desta região";
    b.style.cssText = "margin-left:8px;font-size:11.5px;padding:1px 8px;border-radius:10px;border:1px solid rgba(255,255,255,.5);background:rgba(255,255,255,.15);color:#fff;cursor:pointer;min-height:0";
    b.onclick = function () {
      var nomeL = {}; LOCAIS.forEach(function (d) { nomeL[d.k] = d.nome; });
      var linhas = ks.map(function (k) {
        var v = f[k], ruim = /padrão|não informado|neutro/.test(v);
        return "<tr><td style='padding:4px 8px'>" + esc(ROT_FONTES[k] || nomeL[k] || k) + "</td><td style='padding:4px 8px;color:" + (ruim ? "#8a5200" : "#1a7f37") + "'>" + esc(v) + "</td></tr>";
      }).join("");
      var html = "<p>Região criada no assistente em " + esc(R.criado_em || "") + ". Os itens em laranja usam valor-padrão ou ainda não têm dados: os resultados que dependem deles são preliminares.</p>" +
        "<table style='border-collapse:collapse'>" + linhas + "</table>" +
        "<p class='nota'>Para corrigir um valor, mude-o na aba correspondente e salve como cenário. Para levar a região a outro computador, use <i>Baixar o pacote desta região</i> no seletor de região.</p>";
      if (root.APP && root.APP.dialogo) root.APP.dialogo("Origem dos dados – " + esc(R.nome), html, [["Fechar", null]]);
      else alert(html.replace(/<[^>]+>/g, " "));
    };
    sub.appendChild(b);
  }

  root.REGLOCAL = { listar: listar, obter: obter, salvar: salvar, apagar: apagar, montar: montar, assistente: assistente, seletor: seletor,
    qualidade: qualidade, importar: importar, exportar: exportar, TIPOS: TIPOS, LOCAIS: LOCAIS };
})(window);
