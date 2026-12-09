/* =====================================================================
   Maquete 3D a partir do cenário aberto no simulador.

   MAQGER.gerar() monta os dados da maquete (o mesmo formato de maquete/dados_maquete.js)
   com o cenário atual: lotes, estruturas, acessos, cabo, pontos, setores de coleta,
   digestores e os números de energia. Em regiões criadas no assistente, monta também
   o entorno: vias, avenida de acesso, cursos d'água, faixas de APP, áreas residenciais
   e casas. Em Santa Cruz o entorno continua o do arquivo original (feito com os dados
   da prefeitura) e só o projeto é trocado.

   MAQGER.abrir() guarda os dados no navegador e abre maquete/index.html?dm=sim.
   Coordenadas da maquete: x = E − E0 (leste), z = N0 − N (sul), com origem no centro
   do lote da usina do arranjo-base (dados.frame_usina), como no arquivo original.
   ===================================================================== */
(function (root) {
  "use strict";
  var CHAVE = "biogas_maquete_dm_v1";

  function gerar() {
    var D = root.DADOS, RG = root.REGIAO || {}, st = root.APP.estado(), S = st.S, R = st.R;
    var x0 = D.frame_usina.cx, y0 = D.frame_usina.cy;
    var r1 = function (v) { return Math.round(v * 10) / 10; };
    var L = function (p) { return [r1(p[0] - x0), r1(y0 - p[1])]; };
    var LL = function (a) { return (a || []).map(L); };
    var moldura = function (anel) {   // o: 1º vértice; u: ao longo da frente; v: para o fundo
      var o = anel[0], a = anel[1], b = anel[3], w = Math.hypot(a[0] - o[0], a[1] - o[1]), h = Math.hypot(b[0] - o[0], b[1] - o[1]);
      return { o: o, u: [(a[0] - o[0]) / w, (a[1] - o[1]) / w], v: [(b[0] - o[0]) / h, (b[1] - o[1]) / h], w: Math.round(w * 100) / 100, h: Math.round(h * 100) / 100 };
    };
    var est = function (lista) {
      return (lista || []).filter(function (e) { return !e.oculta; }).map(function (e) {
        return { nome: e.nome, grupo: e.grupo, anel: LL(e.anel), altura: e.altura, desc: e.desc, odor: !!e.odor };
      });
    };
    var loteU = LL(R.loteU), loteE = LL(R.loteE);
    var dm = {
      loteU: loteU, loteE: loteE, acesso: LL(R.acesso), acessoE: LL(R.acessoE), cabo: LL(R.cabo),
      portao: L(R.portao), entradaE: L(R.entradaE), estU: est(R.estU), estE: est(R.estE),
      pts: (R.pts || []).map(function (p) { return { nome: p.nome, grupo: p.grupo, xy: L(p.xy) }; }),
      fu: moldura(loteU), fe: moldura(loteE),
      dg: { D: R.dim.digestor.D, H: R.dim.digestor.H, n: R.dim.digestor.n },
      setores: (R.rot || []).map(function (r, i) {
        var paradas = (r.ordem || []).slice(1).filter(function (g) { return g && g.nome != null; }).map(function (g) {
          var q = L([g.x, g.y]); return [g.nome, Math.round(q[0]), Math.round(q[1]), Math.round(g.kg_dia_operacao || g.kg_dia_medio || 0), g.cat];
        });
        return { nome: D.setores[r.setor_n != null ? r.setor_n : i] || ("Setor " + (i + 1)), ng: r.n_geradores, kg: Math.round(r.kg_dia), km: r.circuito_km, v: r.viagens_d || 1, paradas: paradas };
      }).filter(function (s) { return s.paradas.length; })
    };
    var e = R.dim.energia || {}, d = R.dim;
    var P = {
      chp_kw: Math.round(e.gerador_nominal_kw || 100), chp_bruto_med: Math.round(e.potencia_media_kw || 94), bio_nm3_h: Math.round((d.biogas_nm3_h || 45) * 10) / 10,
      gas_m3: Math.round(d.gasometro_m3 || 400), aux_kw: Math.round((e.auxiliar_kwh_d || 350) / 24 * 10) / 10,
      fv_kwp: Math.round(e.fv_kwp || 0), fv_kwh_dia: Math.round(e.fv_kwh_d || 0)
    };
    P.nm3_por_kwh = P.chp_bruto_med ? P.bio_nm3_h / P.chp_bruto_med : 0.48;
    var nCam = (R.eco && R.eco.n_caminhoes) || dm.setores.length;
    var nomeAv = D.avenida_nome || (RG.estudo_de_caso === false ? "via de acesso" : "Av. João XXIII");
    var info = {
      regiao: RG.id, nome: RG.nome, nome_curto: RG.nome_curto || RG.nome, avenida: nomeAv, q: R.q, total_t_d: R.total_t_d,
      caminhoes: nCam, P: P, co2_t_ano: R.carb && isFinite(R.carb.metodo_relatorio) ? R.carb.metodo_relatorio : null, gerado_em: new Date().toISOString(), cenario: (document.querySelector("#sel-cenario") || {}).value || ""
    };

    var completo = RG.estudo_de_caso === false;
    if (completo) entorno(dm, D, L, LL);
    return { versao: 1, completo: completo, dm: dm, info: info };
  }

  /* entorno de uma região criada no assistente */
  function entorno(dm, D, L, LL) {
    var perto = function (pl, raio) { return pl.some(function (p) { return Math.hypot(p[0], p[1]) < raio; }); };
    // avenida principal: a via escolhida no assistente, estendida para ter ≥ 300 m dos dois lados da entrada
    var av = LL((D.avenida || [])[0] || []);
    if (av.length < 2) { var a0 = dm.acesso[0] || [0, 0]; av = [[a0[0] - 400, a0[1]], [a0[0] + 400, a0[1]]]; }
    var comp = function (l) { var s = 0; for (var i = 1; i < l.length; i++) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return s; };
    var proj = function (l, p) {
      var best = { d: Infinity, s: 0 }, acc = 0;
      for (var i = 1; i < l.length; i++) {
        var a = l[i - 1], b = l[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
        var d = Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); if (d < best.d) best = { d: d, s: acc + t * Math.sqrt(l2) }; acc += Math.sqrt(l2);
      }
      return best.s;
    };
    var estender = function (l, inicio, m) {
      var a = inicio ? l[1] : l[l.length - 2], b = inicio ? l[0] : l[l.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz) || 1;
      var p = [Math.round((b[0] + dx / n * m) * 10) / 10, Math.round((b[1] + dz / n * m) * 10) / 10];
      if (inicio) l.unshift(p); else l.push(p);
    };
    var s0 = proj(av, dm.acesso[0] || [0, 0]);
    if (s0 < 320) estender(av, true, 320 - s0);
    var Lt = comp(av), s1 = proj(av, dm.acesso[0] || [0, 0]);
    if (Lt - s1 < 320) estender(av, false, 320 - (Lt - s1));
    dm.av = av; dm.avenida = [av];
    dm.vias = (D.vias || []).map(LL).filter(function (l) { return l.length > 1 && perto(l, 1300); }).slice(0, 700);

    // cursos d'água (faixa de água) e APP
    var faixa = function (l, w) {
      var out = [];
      for (var i = 1; i < l.length; i++) {
        var a = l[i - 1], b = l[i], n = Math.hypot(b[0] - a[0], b[1] - a[1]); if (n < 0.5) continue;
        var nx = -(b[1] - a[1]) / n * w / 2, nz = (b[0] - a[0]) / n * w / 2;
        out.push([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz], [a[0] + nx, a[1] + nz]]);
      }
      return out;
    };
    dm.agua = []; dm.app = [];
    (D.rios_linhas || []).forEach(function (r) {
      var l = LL(r.linha); if (!perto(l, 2000)) return;
      dm.agua = dm.agua.concat(faixa(l, r.faixa >= 50 ? 12 : 4));
      dm.app = dm.app.concat(faixa(l, 2 * r.faixa));
    });
    dm.app = dm.app.slice(0, 600); dm.agua = dm.agua.slice(0, 600);
    dm.canal = []; dm.cessao = [];

    // áreas residenciais (só as grandes viram piso) e casas
    var area = function (r) { var s = 0; for (var i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(s / 2); };
    var dentro = function (p, r) { var c = false; for (var i = 0, j = r.length - 1; i < r.length; j = i++) { var a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    var resid = (D.residencial || []).map(LL).filter(function (r) { return perto(r, 1500); });
    dm.residencial = resid.filter(function (r) { return area(r) > 2000; }).slice(0, 200);
    var semente = 7, rnd = function () { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
    var casas = [], viasP = dm.vias.concat([av]);
    var longeDaVia = function (p) {
      for (var i = 0; i < viasP.length; i++) { var l = viasP[i]; for (var k = 1; k < l.length; k++) { var a = l[k - 1], b = l[k], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)); if (Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t) < 7) return false; } }
      return true;
    };
    var foraDosLotes = function (p) { return !dentro(p, dm.loteU) && !dentro(p, dm.loteE) && Math.hypot(p[0] - dm.fu.o[0], p[1] - dm.fu.o[1]) > 30; };
    var casa = function (p) {
      if (casas.length >= 2500 || !foraDosLotes(p) || !longeDaVia(p)) return;
      casas.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round((6 + rnd() * 4) * 10) / 10, Math.round((7 + rnd() * 4) * 10) / 10, rnd() < 0.7 ? 1 : 2, Math.floor(rnd() * 8), 0]);
    };
    resid.forEach(function (r) {
      var a = area(r);
      if (a < 1000) { var cx = 0, cz = 0, n = r.length - 1; for (var i = 0; i < n; i++) { cx += r[i][0]; cz += r[i][1]; } casa([cx / n, cz / n]); return; }
      var xs = r.map(function (p) { return p[0]; }), zs = r.map(function (p) { return p[1]; });
      for (var x = Math.min.apply(null, xs) + 8; x < Math.max.apply(null, xs); x += 15)
        for (var z = Math.min.apply(null, zs) + 8; z < Math.max.apply(null, zs); z += 16) { var p = [x + (rnd() - 0.5) * 3, z + (rnd() - 0.5) * 3]; if (dentro(p, r)) casa(p); }
    });
    dm.casas = casas;
  }

  function abrir(ev) {
    if (ev) ev.preventDefault();
    var pac;
    try { pac = gerar(); } catch (e) { alert("Não foi possível montar a maquete deste cenário: " + e.message); return; }
    try { localStorage.setItem(CHAVE, JSON.stringify(pac)); }
    catch (e) { alert("O navegador não deixou guardar os dados da maquete (armazenamento cheio ou bloqueado)."); return; }
    var w = window.open("maquete/index.html?dm=sim", "_blank");
    if (w) { try { w.opener = null; } catch (e) { } } else location.href = "maquete/index.html?dm=sim";
  }

  function ligar() {
    var a = document.getElementById("lk-maquete"); if (!a) return;
    a.href = "maquete/index.html?dm=sim";
    a.title = "Abrir a maquete 3D do cenário aberto (nova aba): lotes, estruturas, acessos, coleta e energia do simulador";
    a.addEventListener("click", abrir);
  }

  root.MAQGER = { gerar: gerar, abrir: abrir, ligar: ligar, CHAVE: CHAVE };
})(window);
