/* Modelos 3D procedurais da maquete: carros, ônibus, caminhões, pessoas, ciclistas, semáforos e mobiliário urbano.
   Tudo é gerado por código (sem arquivos de modelo), com materiais PBR para reflexos do ambiente. */
(function () {
"use strict";
var T = THREE, BGU = THREE.BufferGeometryUtils;
var MOD = { mats: [] };
function std(op) { var m = new T.MeshStandardMaterial(op); MOD.mats.push(m); return m; }
MOD.std = std;
var cache = {};
function pintura(cor) { var k = "p" + cor; if (!cache[k]) cache[k] = std({ color: cor, metalness: 0.5, roughness: 0.3 }); return cache[k]; }
function fosco(cor, r) { var k = "f" + cor + (r || ""); if (!cache[k]) cache[k] = std({ color: cor, metalness: 0.05, roughness: r || 0.75 }); return cache[k]; }
MOD.pintura = pintura; MOD.fosco = fosco;
var M = MOD.M = {
  vidro: std({ color: "#121c26", metalness: 0.75, roughness: 0.06, side: THREE.DoubleSide }),
  pneu: std({ color: "#141414", metalness: 0, roughness: 0.92 }),
  aro: std({ color: "#c4c8cd", metalness: 0.9, roughness: 0.28 }),
  preto: std({ color: "#1e2124", metalness: 0.2, roughness: 0.55 }),
  plastico: std({ color: "#2a2d30", metalness: 0, roughness: 0.8 }),
  branco: std({ color: "#f3f3f0", metalness: 0.25, roughness: 0.4 }),
  cinza: std({ color: "#8d9196", metalness: 0.6, roughness: 0.35 }),
  farol: new T.MeshStandardMaterial({ color: "#eef2f5", emissive: "#fff3d6", emissiveIntensity: 0.25, metalness: 0.2, roughness: 0.15 }),
  lanternaBase: new T.MeshStandardMaterial({ color: "#6e0f0f", emissive: "#ff2614", emissiveIntensity: 0.15, roughness: 0.3 }),
  ambar: new T.MeshBasicMaterial({ color: "#ffb21a", toneMapped: false })
};
function semIndice(g) { return g.index ? g.toNonIndexed() : g; }
function juntar(lista) {
  /* lista de [geometria, índice do material] → geometria única com grupos */
  var geos = [], mats = [];
  lista.forEach(function (it) { var g = semIndice(it[0]); if (!g.attributes.uv) g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); geos.push(g); mats.push(it[1]); });
  var m = BGU.mergeBufferGeometries(geos, true);
  m.groups.forEach(function (gr, i) { gr.materialIndex = mats[i]; });
  return m;
}
function caixa(l, h, w, x, y, z) { var g = new T.BoxGeometry(l, h, w); g.translate(x || 0, y || 0, z || 0); return g; }
function cil(r1, r2, h, seg, x, y, z, eixo) {
  var g = new T.CylinderGeometry(r1, r2, h, seg || 12);
  if (eixo === "z") g.rotateX(Math.PI / 2); else if (eixo === "x") g.rotateZ(Math.PI / 2);
  g.translate(x || 0, y || 0, z || 0); return g;
}
function esfera(r, x, y, z, sx, sy, sz, ws, hs) { var g = new T.SphereGeometry(r, ws || 12, hs || 8); g.scale(sx || 1, sy || 1, sz || 1); g.translate(x || 0, y || 0, z || 0); return g; }
/* perfil lateral (x comprimento, y altura) extrudado na largura, com bordas arredondadas */
function perfil(cmds, larg, bev) {
  var s = new T.Shape();
  cmds.forEach(function (c) { if (c[0] === "m") s.moveTo(c[1], c[2]); else if (c[0] === "l") s.lineTo(c[1], c[2]); else s.quadraticCurveTo(c[1], c[2], c[3], c[4]); });
  var d = Math.max(0.01, larg - 2 * bev);
  var g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev * 0.6, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -d / 2); return g;
}
function poligonoX(pts, larg) { /* polígono no plano xy extrudado (sem chanfro) e centrado em z */
  var s = new T.Shape(); pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
  var g = new T.ExtrudeGeometry(s, { depth: larg, bevelEnabled: false }); g.translate(0, 0, -larg / 2); return g;
}
/* faixa inclinada (para-brisa) entre dois pontos do perfil */
function vidroInclinado(a, b, larg, desloc) {
  var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = dy / L, ny = -dx / L;
  if (nx * (a[0] > 0 ? 1 : -1) < 0) { nx = -nx; ny = -ny; }
  var g = new T.PlaneGeometry(L, larg); g.rotateX(-Math.PI / 2);
  g.rotateZ(Math.atan2(dy, dx));
  /* depois do giro o plano fica com normal ±(nx, ny); confirma a face externa */
  g.translate((a[0] + b[0]) / 2 + nx * desloc, (a[1] + b[1]) / 2 + ny * desloc, 0);
  return g;
}
function rodas(eixos, meiaBit, r, larg) {
  var pneus = [], aros = [];
  eixos.forEach(function (x) { [-1, 1].forEach(function (s) {
    pneus.push(cil(r, r, larg, 16, x, r, s * meiaBit, "z"));
    aros.push(cil(r * 0.62, r * 0.62, larg + 0.02, 12, x, r, s * meiaBit, "z"));
  }); });
  return juntar(pneus.map(function (g) { return [g, 0]; }).concat(aros.map(function (g) { return [g, 1]; })));
}
function malhaRodas(geo) { var m = new T.Mesh(geo, [M.pneu, M.aro]); m.castShadow = true; return m; }

// =====================================================================  CARROS
var CARROS = {};
function defCarro(nome, L, W, corpo, estufa, para, tras, alt) {
  /* corpo: comandos do perfil; estufa: [traseira-baixo, traseira-alto, frente-alto, frente-baixo] na linha da cintura */
  var g = perfil(corpo, W, 0.09);
  var e = estufa, ins = 0.07;
  var lat = poligonoX([[e[0][0] + ins + 0.05, e[0][1] + 0.02], [e[1][0] + ins, e[1][1] - 0.05], [e[2][0] - ins, e[2][1] - 0.05], [e[3][0] - ins - 0.08, e[3][1] + 0.02]], W + 0.012);
  var pb = vidroInclinado(e[3], e[2], W - 0.28, 0.012), tr = vidroInclinado(e[0], e[1], W - 0.32, 0.012);
  var h = alt || 0.74;
  var farois = juntar([[caixa(0.06, 0.13, 0.38, L / 2 + 0.005, h, 0.55), 0], [caixa(0.06, 0.13, 0.38, L / 2 + 0.005, h, -0.55), 0]]);
  var lant = juntar([[caixa(0.06, 0.14, 0.42, -L / 2 - 0.005, h + 0.05, 0.6), 0], [caixa(0.06, 0.14, 0.42, -L / 2 - 0.005, h + 0.05, -0.6), 0]]);
  var para_ = caixa(0.12, 0.2, W - 0.02, L / 2 - 0.02, 0.4, 0), tras_ = caixa(0.12, 0.2, W - 0.02, -L / 2 + 0.02, 0.4, 0);
  var placa = caixa(0.03, 0.13, 0.4, -L / 2 - 0.04, 0.55, 0);
  CARROS[nome] = {
    L: L, W: W,
    corpo: juntar([[g, 0], [lat, 1], [pb, 1], [tr, 1], [para_, 2], [tras_, 2], [placa, 3]]),
    farois: farois, lant: lant,
    rodas: rodas([L / 2 - 0.85, -L / 2 + 0.82], W / 2 - 0.06, 0.33, 0.23)
  };
}
defCarro("sedan", 4.6, 1.8,
  [["m", -2.3, 0.3], ["l", -2.3, 0.8], ["q", -2.28, 0.97, -2.0, 0.99], ["l", -1.42, 1.01], ["l", -0.9, 1.43], ["l", 0.38, 1.45], ["l", 1.05, 1.03], ["l", 2.0, 0.9], ["q", 2.3, 0.86, 2.3, 0.6], ["l", 2.3, 0.3]],
  [[-1.42, 1.01], [-0.9, 1.43], [0.38, 1.45], [1.05, 1.03]]);
defCarro("hatch", 4.05, 1.76,
  [["m", -2.02, 0.3], ["l", -2.02, 0.98], ["l", -1.82, 1.41], ["l", 0.28, 1.45], ["l", 0.98, 1.02], ["l", 1.8, 0.9], ["q", 2.02, 0.86, 2.02, 0.6], ["l", 2.02, 0.3]],
  [[-2.0, 1.02], [-1.82, 1.41], [0.28, 1.45], [0.98, 1.02]]);
defCarro("suv", 4.7, 1.9,
  [["m", -2.35, 0.36], ["l", -2.35, 1.12], ["l", -2.2, 1.66], ["l", 0.45, 1.7], ["l", 1.12, 1.18], ["l", 2.1, 1.08], ["q", 2.35, 1.0, 2.35, 0.7], ["l", 2.35, 0.36]],
  [[-2.32, 1.18], [-2.2, 1.66], [0.45, 1.7], [1.12, 1.18]], 0, 0, 0.88);
var CORES_CARRO = ["#e8e9eb", "#1f2328", "#9ba2a9", "#b3201f", "#f4f4f2", "#1f4f8c", "#5e6166", "#c9b089", "#2f6b46", "#e0a21b", "#8a1d2c", "#d8dadc"];
MOD.carro = function (op) {
  op = op || {};
  var tipos = ["sedan", "hatch", "hatch", "sedan", "suv"], t = op.tipo || tipos[Math.floor(Math.random() * tipos.length)], C = CARROS[t];
  var cor = op.cor || CORES_CARRO[Math.floor(Math.random() * CORES_CARRO.length)];
  var g = new T.Group();
  var lant = M.lanternaBase.clone();
  var corpo = new T.Mesh(C.corpo, [pintura(cor), M.vidro, M.plastico, M.branco]); corpo.castShadow = true; corpo.receiveShadow = true; g.add(corpo);
  g.add(new T.Mesh(C.farois, [M.farol])); g.add(new T.Mesh(C.lant, [lant]));
  g.add(malhaRodas(C.rodas));
  if (op.ev) { var faixa = new T.Mesh(caixa(C.L * 0.5, 0.05, C.W + 0.03, 0, 0.62, 0), new T.MeshBasicMaterial({ color: "#19c37d", toneMapped: false })); g.add(faixa); }
  g.userData = { L: C.L + 0.2, W: C.W, lant: lant };
  return g;
};

// =====================================================================  ÔNIBUS
var ONI = (function () {
  var L = 12, W = 2.55;
  var corpo = perfil([["m", -6, 0.38], ["l", -6, 3.0], ["q", -6, 3.15, -5.8, 3.16], ["l", 5.75, 3.16], ["q", 6.0, 3.13, 6.02, 2.85], ["l", 6.06, 0.85], ["q", 6.06, 0.45, 5.88, 0.38]], W, 0.1);
  var janelas = caixa(10.6, 1.25, W + 0.02, -0.4, 2.1, 0);
  var parabrisa = caixa(0.08, 1.55, W - 0.25, 6.05, 1.95, 0);
  var portas = juntar([[caixa(1.15, 2.3, 0.04, 4.75, 1.62, W / 2 + 0.01), 0], [caixa(1.15, 2.3, 0.04, -0.6, 1.62, W / 2 + 0.01), 0]]);
  var teto = caixa(3.2, 0.32, 1.6, -1.0, 3.32, 0);
  var saia = caixa(L - 0.1, 0.28, W + 0.01, 0, 0.52, 0);
  var g = juntar([[corpo, 0], [janelas, 1], [parabrisa, 1], [portas, 1], [teto, 2], [saia, 3]]);
  return { L: L, W: W, corpo: g, rodas: rodas([3.9, -3.5], W / 2 - 0.1, 0.5, 0.3), letreiro: caixa(0.05, 0.3, 1.9, 6.08, 2.92, 0),
    farois: juntar([[caixa(0.05, 0.16, 0.4, 6.07, 0.85, 0.85), 0], [caixa(0.05, 0.16, 0.4, 6.07, 0.85, -0.85), 0]]),
    lant: juntar([[caixa(0.05, 0.4, 0.22, -6.02, 1.0, 1.05), 0], [caixa(0.05, 0.4, 0.22, -6.02, 1.0, -1.05), 0]]) };
})();
function texLetreiro(txt) {
  var c = document.createElement("canvas"); c.width = 256; c.height = 40; var g = c.getContext("2d");
  g.fillStyle = "#120a00"; g.fillRect(0, 0, 256, 40); g.fillStyle = "#ffae1a"; g.font = "bold 24px monospace"; g.textAlign = "center"; g.fillText(txt, 128, 29);
  var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
}
var LINHAS = ["SANTA CRUZ", "CAMPO GRANDE", "ITAGUAÍ", "SEPETIBA", "PACIÊNCIA"].map(texLetreiro);
var CORES_ONIBUS = ["#f2c230", "#2c6fb5", "#e05a2b", "#1f7a4d", "#d8d8d4"];
MOD.onibus = function () {
  var g = new T.Group(), cor = CORES_ONIBUS[Math.floor(Math.random() * CORES_ONIBUS.length)];
  var lant = M.lanternaBase.clone();
  var corpo = new T.Mesh(ONI.corpo, [pintura(cor), M.vidro, M.branco, M.plastico]); corpo.castShadow = true; corpo.receiveShadow = true; g.add(corpo);
  g.add(malhaRodas(ONI.rodas));
  var tex = LINHAS[Math.floor(Math.random() * LINHAS.length)];
  var let_ = new T.Mesh(ONI.letreiro, new T.MeshBasicMaterial({ color: "#ffffff", map: tex, toneMapped: false })); g.add(let_);
  g.add(new T.Mesh(ONI.farois, [M.farol])); g.add(new T.Mesh(ONI.lant, [lant]));
  g.userData = { L: 12.2, W: 2.55, lant: lant }; return g;
};

// =====================================================================  CAMINHÕES
var BAU = (function () {
  var cab = perfil([["m", 2.25, 0.62], ["l", 2.25, 2.95], ["l", 3.85, 2.95], ["q", 4.25, 2.9, 4.3, 2.35], ["l", 4.32, 0.62]], 2.4, 0.08);
  var jan = poligonoX([[2.55, 1.85], [2.55, 2.7], [3.75, 2.7], [4.05, 2.05], [4.05, 1.85]], 2.42);
  var pb = caixa(0.06, 0.8, 2.1, 4.31, 2.18, 0);
  var bau = perfil([["m", -4.3, 0.95], ["l", -4.3, 3.6], ["l", 2.05, 3.6], ["l", 2.05, 0.95]], 2.5, 0.04);
  var chassi = caixa(8.4, 0.3, 1.0, 0, 0.75, 0);
  var paralama = caixa(0.2, 0.35, 2.36, 4.33, 0.75, 0);
  return { corpo: juntar([[cab, 0], [jan, 1], [pb, 1], [bau, 2], [chassi, 3], [paralama, 3]]), rodas: rodas([3.25, -2.4, -3.45], 1.08, 0.5, 0.32),
    farois: juntar([[caixa(0.05, 0.18, 0.35, 4.35, 0.95, 0.85), 0], [caixa(0.05, 0.18, 0.35, 4.35, 0.95, -0.85), 0]]),
    lant: juntar([[caixa(0.05, 0.25, 0.25, -4.33, 1.1, 1.0), 0], [caixa(0.05, 0.25, 0.25, -4.33, 1.1, -1.0), 0]]) };
})();
var CORES_CAB = ["#8b2f2f", "#2f5f8b", "#e8e8e6", "#3d6b3a", "#d97b1e"];
MOD.caminhao = function () {
  var g = new T.Group(), lant = M.lanternaBase.clone();
  var c = new T.Mesh(BAU.corpo, [pintura(CORES_CAB[Math.floor(Math.random() * CORES_CAB.length)]), M.vidro, fosco("#eceae4", 0.6), M.preto]); c.castShadow = true; c.receiveShadow = true; g.add(c);
  g.add(malhaRodas(BAU.rodas)); g.add(new T.Mesh(BAU.farois, [M.farol])); g.add(new T.Mesh(BAU.lant, [lant]));
  g.userData = { L: 8.8, W: 2.5, lant: lant }; return g;
};
/* caminhão elétrico de coleta (compactador) */
var COL = (function () {
  var cab = perfil([["m", 1.95, 0.62], ["l", 1.95, 2.75], ["l", 3.25, 2.78], ["q", 3.62, 2.72, 3.68, 2.2], ["l", 3.72, 0.62]], 2.3, 0.08);
  var jan = poligonoX([[2.2, 1.75], [2.2, 2.55], [3.18, 2.58], [3.48, 1.95], [3.48, 1.75]], 2.32);
  var pb = caixa(0.06, 0.75, 2.0, 3.71, 2.05, 0);
  var faixa = caixa(1.72, 0.22, 2.33, 2.82, 1.3, 0);
  var comp = perfil([["m", 1.82, 0.9], ["l", 1.82, 3.02], ["l", -2.6, 3.02], ["q", -3.55, 2.95, -3.62, 2.0], ["l", -3.62, 0.9]], 2.36, 0.06);
  var tremonha = perfil([["m", -3.0, 0.75], ["l", -3.65, 0.75], ["l", -3.9, 1.6], ["l", -3.58, 2.2], ["l", -3.0, 2.2]], 2.2, 0.04);
  var chassi = caixa(7.1, 0.28, 1.0, 0.1, 0.72, 0);
  return { corpo: juntar([[cab, 0], [jan, 1], [pb, 1], [faixa, 2], [comp, 3], [tremonha, 4], [chassi, 4]]), rodas: rodas([2.75, -1.95], 1.0, 0.48, 0.3),
    farois: juntar([[caixa(0.05, 0.18, 0.32, 3.74, 0.95, 0.8), 0], [caixa(0.05, 0.18, 0.32, 3.74, 0.95, -0.8), 0]]),
    lant: juntar([[caixa(0.05, 0.3, 0.2, -3.92, 1.3, 0.95), 0], [caixa(0.05, 0.3, 0.2, -3.92, 1.3, -0.95), 0]]) };
})();
function texColeta(id, cor) {
  var c = document.createElement("canvas"); c.width = 512; c.height = 160; var g = c.getContext("2d");
  g.clearRect(0, 0, 512, 160);
  g.fillStyle = "rgba(255,255,255,.95)"; g.font = "bold 46px system-ui, Arial"; g.fillText("COLETA ELÉTRICA", 24, 62);
  g.font = "bold 30px system-ui, Arial"; g.fillText("Usina de Biogás · " + ((window.DM_INFO && DM_INFO.nome_curto) || "Santa Cruz"), 26, 108);
  g.beginPath(); g.arc(440, 80, 52, 0, 7); g.fillStyle = "#fff"; g.fill(); g.fillStyle = cor; g.font = "bold 48px system-ui, Arial"; g.textAlign = "center"; g.fillText(id, 440, 97);
  var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
}
MOD.coleta = function (id, cor) {
  var g = new T.Group(), lant = M.lanternaBase.clone();
  var c = new T.Mesh(COL.corpo, [M.branco, M.vidro, new T.MeshBasicMaterial({ color: "#19c37d", toneMapped: false }), pintura(cor), M.preto]); c.castShadow = true; c.receiveShadow = true; g.add(c);
  g.add(malhaRodas(COL.rodas)); g.add(new T.Mesh(COL.farois, [M.farol])); g.add(new T.Mesh(COL.lant, [lant]));
  var tex = texColeta(id, cor), mt = new T.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
  [1, -1].forEach(function (s) { var p = new T.Mesh(new T.PlaneGeometry(4.0, 1.25), mt); p.position.set(-0.85, 2.0, s * 1.19); if (s < 0) p.rotation.y = Math.PI; g.add(p); });
  var gir = new T.Mesh(cil(0.12, 0.14, 0.18, 10, 2.6, 2.95, 0), M.ambar); g.add(gir);
  g.userData = { L: 7.6, W: 2.36, lant: lant, giroflex: gir }; return g;
};
var FOS = (function () {
  var cab = perfil([["m", 2.2, 0.62], ["l", 2.2, 2.85], ["l", 3.55, 2.88], ["q", 3.95, 2.82, 4.0, 2.25], ["l", 4.04, 0.62]], 2.35, 0.08);
  var jan = poligonoX([[2.45, 1.8], [2.45, 2.65], [3.48, 2.68], [3.8, 2.0], [3.8, 1.8]], 2.37);
  var tanque = cil(1.15, 1.15, 5.0, 20, -0.75, 2.05, 0, "x");
  var tampa1 = esfera(1.15, 1.75, 2.05, 0, 0.3, 1, 1, 16, 10), tampa2 = esfera(1.15, -3.25, 2.05, 0, 0.3, 1, 1, 16, 10);
  var chassi = caixa(7.8, 0.3, 1.0, 0, 0.75, 0);
  return { corpo: juntar([[cab, 0], [jan, 1], [tanque, 2], [tampa1, 2], [tampa2, 2], [chassi, 3]]), rodas: rodas([3.05, -2.2, -3.2], 1.03, 0.5, 0.3) };
})();
MOD.fossa = function () {
  var g = new T.Group();
  var c = new T.Mesh(FOS.corpo, [pintura("#e6781e"), M.vidro, std({ color: "#c7c9cc", metalness: 0.85, roughness: 0.25 }), M.preto]); c.castShadow = true; g.add(c);
  g.add(malhaRodas(FOS.rodas)); g.userData = { L: 8.2, W: 2.35, lant: M.lanternaBase.clone() }; return g;
};

// =====================================================================  PESSOAS E CICLISTAS
var PELES = ["#f1c9a5", "#d9a77c", "#b97f55", "#8d5a3b", "#5e3b26"], CAMISAS = ["#2a78d6", "#d64545", "#f2f2f0", "#2f7d61", "#f2b705", "#7b4fb3", "#e87ba4", "#1f2328", "#ef8a3c", "#4aa3c8"], CALCAS = ["#1f2a44", "#2b2b2b", "#5b4b3a", "#3c5a80", "#8a8a8a", "#c8b38a"], CABELOS = ["#1b1410", "#3b2516", "#6b4a2b", "#c9a46a", "#2b2b2b"];
var GP = {
  coxa: (function () { var g = new T.CylinderGeometry(0.085, 0.07, 0.46, 8); g.translate(0, -0.23, 0); return g; })(),
  canela: (function () { var g = new T.CylinderGeometry(0.065, 0.05, 0.44, 8); g.translate(0, -0.22, 0); return g; })(),
  pe: (function () { var g = new T.BoxGeometry(0.11, 0.08, 0.24); g.translate(0, -0.04, 0.05); return g; })(),
  tronco: (function () { var a = new T.CylinderGeometry(0.19, 0.16, 0.6, 10); a.translate(0, 0.3, 0); var b = new T.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); b.scale(1, 0.45, 0.8); b.translate(0, 0.6, 0); a.scale(1, 1, 0.72); return juntar([[a, 0], [b, 0]]); })(),
  braco: (function () { var g = new T.CylinderGeometry(0.055, 0.045, 0.62, 8); g.translate(0, -0.31, 0); return g; })(),
  cabeca: (function () { return esfera(0.115, 0, 0, 0, 0.9, 1.08, 1, 12, 10); })(),
  cabelo: (function () { var g = new T.SphereGeometry(0.122, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55); g.translate(0, 0.02, -0.01); return g; })()
};
MOD.pessoa = function (op) {
  op = op || {};
  var pele = fosco(PELES[Math.floor(Math.random() * PELES.length)], 0.7), camisa = fosco(op.camisa || CAMISAS[Math.floor(Math.random() * CAMISAS.length)], 0.85), calca = fosco(CALCAS[Math.floor(Math.random() * CALCAS.length)], 0.85), cab = fosco(CABELOS[Math.floor(Math.random() * CABELOS.length)], 0.9), sapato = fosco("#262626", 0.6);
  var g = new T.Group(), alt = 0.92 + Math.random() * 0.12;
  var corpo = new T.Group(); corpo.position.y = alt; g.add(corpo);
  function perna(lado) {
    var coxa = new T.Mesh(GP.coxa, calca); coxa.position.set(lado * 0.1, 0, 0);
    var canela = new T.Mesh(GP.canela, calca); canela.position.y = -0.46; coxa.add(canela);
    var pe = new T.Mesh(GP.pe, sapato); pe.position.y = -0.44; canela.add(pe);
    coxa.castShadow = canela.castShadow = true; corpo.add(coxa); return { coxa: coxa, canela: canela };
  }
  var pe1 = perna(1), pe2 = perna(-1);
  var tronco = new T.Mesh(GP.tronco, camisa); tronco.castShadow = true; corpo.add(tronco);
  var ombro = 0.56;
  function braco(lado) { var b = new T.Mesh(GP.braco, camisa); b.position.set(lado * 0.23, ombro, 0); b.castShadow = true; corpo.add(b); var m = new T.Mesh(esfera(0.05, 0, -0.64, 0), pele); b.add(m); return b; }
  var b1 = braco(1), b2 = braco(-1);
  var cabeca = new T.Mesh(GP.cabeca, pele); cabeca.position.y = ombro + 0.26; corpo.add(cabeca);
  var cabelo = new T.Mesh(GP.cabelo, cab); cabeca.add(cabelo);
  if (op.capacete) { var cp = new T.Mesh(esfera(0.135, 0, 0.03, 0, 1, 0.75, 1.15), std({ color: op.capacete, roughness: 0.4 })); cabeca.add(cp); }
  g.userData = { corpo: corpo, pernas: [pe1, pe2], bracos: [b1, b2], tronco: tronco, alt: alt, L: 0.6 };
  return g;
};
MOD.andar = function (p, fase, amp) {
  var u = p.userData, a = (amp == null ? 0.55 : amp), s = Math.sin(fase);
  u.pernas[0].coxa.rotation.x = s * a; u.pernas[1].coxa.rotation.x = -s * a;
  u.pernas[0].canela.rotation.x = Math.max(0, -Math.cos(fase)) * a * 1.1; u.pernas[1].canela.rotation.x = Math.max(0, Math.cos(fase)) * a * 1.1;
  u.bracos[0].rotation.x = -s * a * 0.8; u.bracos[1].rotation.x = s * a * 0.8;
  u.corpo.position.y = u.alt + Math.abs(Math.cos(fase)) * 0.03 * (a / 0.55);
};
MOD.parado = function (p) { MOD.andar(p, 0, 0); };
/* bicicleta + ciclista pedalando (pernas com cinemática inversa até o pedal) */
var BIKE = (function () {
  function tubo(a, b, r) { var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), g = new T.CylinderGeometry(r, r, L, 6); g.rotateZ(-Math.atan2(dx, dy)); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); return g; }
  var R = 0.34, tras = [-0.52, R], frente = [0.52, R], movel = [0.0, 0.32], selim = [-0.14, 0.92], guidao = [0.42, 0.98];
  var quadro = juntar([[tubo(tras, movel, 0.02), 0], [tubo(movel, selim, 0.022), 0], [tubo(selim, tras, 0.018), 0], [tubo(movel, [0.36, 0.88], 0.022), 0], [tubo([0.36, 0.88], selim, 0.02), 0], [tubo(frente, [0.4, 0.9], 0.02), 0], [tubo([0.4, 0.9], guidao, 0.02), 0]]);
  var roda = new T.TorusGeometry(R, 0.028, 6, 24), cubo = cil(0.03, 0.03, 0.1, 6, 0, 0, 0, "z");
  var rodas = juntar([[roda.clone().translate(tras[0], tras[1], 0), 0], [roda.clone().translate(frente[0], frente[1], 0), 0], [cubo.clone().translate(tras[0], tras[1], 0), 1], [cubo.clone().translate(frente[0], frente[1], 0), 1]]);
  var extras = juntar([[caixa(0.24, 0.05, 0.12, selim[0], selim[1] + 0.03, 0), 0], [cil(0.015, 0.015, 0.52, 6, guidao[0], guidao[1], 0, "z"), 0]]);
  return { quadro: quadro, rodas: rodas, extras: extras, movel: movel, selim: selim, guidao: guidao };
})();
var CORES_BIKE = ["#c62828", "#1565c0", "#2e7d32", "#f9a825", "#212121", "#e0e0e0", "#ff7043"];
MOD.ciclista = function () {
  var g = new T.Group();
  var q = new T.Mesh(BIKE.quadro, [pintura(CORES_BIKE[Math.floor(Math.random() * CORES_BIKE.length)])]); q.castShadow = true; g.add(q);
  g.add(new T.Mesh(BIKE.rodas, [M.pneu, M.cinza])); g.add(new T.Mesh(BIKE.extras, [M.preto]));
  var p = MOD.pessoa({ capacete: Math.random() < 0.5 ? "#f5f5f5" : null });
  var u = p.userData;
  p.rotation.y = Math.PI / 2;  /* pessoa olha para +z; a bicicleta anda em +x */
  p.position.set(BIKE.selim[0] - 0.02, BIKE.selim[1] + 0.06 - u.alt, 0);
  u.tronco.rotation.x = 0.42; u.bracos.forEach(function (b) { b.rotation.x = -1.05; });
  u.corpo.children.forEach(function (c) { if (c.geometry === GP.cabeca) c.position.z = 0.16; });
  g.add(p); g.userData = { L: 1.8, W: 0.6, pessoa: p };
  return g;
};
MOD.pedalar = function (c, fase) {
  /* pé em círculo de raio 0.17 em volta do movimento central; joelho por lei dos cossenos */
  var p = c.userData.pessoa, u = p.userData, hip = [BIKE.selim[0] + 0.02, BIKE.selim[1] + 0.06], l1 = 0.46, l2 = 0.5;
  [0, 1].forEach(function (k) {
    var f = fase + k * Math.PI, pe = [BIKE.movel[0] + Math.cos(f) * 0.17, BIKE.movel[1] + Math.sin(f) * 0.17];
    var dx = pe[0] - hip[0], dy = pe[1] - hip[1], d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
    var a = Math.atan2(dx, -dy), cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), A = Math.acos(Math.max(-1, Math.min(1, cosA)));
    var cosK = (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), K = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosK)));
    /* no referencial da pessoa (girada −90°), frente da bicicleta = +z local → rotação em x */
    u.pernas[k].coxa.rotation.x = -(a + A); u.pernas[k].canela.rotation.x = K;
  });
};

// =====================================================================  SEMÁFOROS E MOBILIÁRIO
MOD.semaforo = function (op) {
  /* op.cabecas: [{tipo:"veic"|"ped", x (no braço), ang}] ; devolve {grupo, focos:[{v,a,vd}]} */
  var g = new T.Group(), alt = op.alt || 4.2, braco = op.braco || 0;
  var poste = new T.Mesh(cil(0.08, 0.1, alt, 10, 0, alt / 2, 0), M.cinza); poste.castShadow = true; g.add(poste);
  if (braco) { var b = new T.Mesh(cil(0.06, 0.06, braco, 8, braco / 2, alt - 0.25, 0, "x"), M.cinza); g.add(b); }
  var focos = [];
  (op.cabecas || []).forEach(function (c) {
    var h = new T.Group(), n = c.tipo === "ped" ? 2 : 3, H = n * 0.32 + 0.08;
    var caixa_ = new T.Mesh(caixa(0.26, H, 0.34, 0, 0, 0), M.preto); caixa_.castShadow = true; h.add(caixa_);
    var lamp = [];
    var cores = c.tipo === "ped" ? ["#ff2b1c", "#25e07a"] : ["#ff2b1c", "#ffb21a", "#25e07a"];
    for (var i = 0; i < n; i++) {
      var m = new T.MeshBasicMaterial({ color: "#222", toneMapped: false }); m.userData = { liga: cores[i] };
      var l = new T.Mesh(cil(0.11, 0.11, 0.04, 14, 0.14, H / 2 - 0.2 - i * 0.32, 0, "x"), m); h.add(l); lamp.push(m);
      var pala = new T.Mesh(cil(0.13, 0.13, 0.1, 14, 0.2, H / 2 - 0.16 - i * 0.32, 0, "x"), M.preto); pala.scale.set(1, 0.5, 1); h.add(pala);
    }
    h.position.set(c.x || 0, c.y || alt - 0.8, 0); h.rotation.y = c.ang || 0; g.add(h);
    focos.push({ tipo: c.tipo, lamp: lamp });
  });
  return { grupo: g, focos: focos };
};
MOD.acender = function (foco, estado) {
  /* estado: "G","Y","R" (veículos) ou "G","R","Rp" (pedestres; Rp = vermelho piscando) */
  foco.lamp.forEach(function (m, i) {
    var on = foco.tipo === "ped" ? ((estado === "G" && i === 1) || ((estado === "R" || estado === "Rp") && i === 0)) : ((estado === "R" && i === 0) || (estado === "Y" && i === 1) || (estado === "G" && i === 2));
    if (estado === "Rp" && i === 0 && Math.floor(performance.now() / 400) % 2) on = false;
    m.color.set(on ? m.userData.liga : "#202020");
  });
};
MOD.pontoOnibus = function () {
  var g = new T.Group();
  var vidro = new T.MeshStandardMaterial({ color: "#bcd6e6", metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.35 });
  var geo = juntar([[caixa(6, 0.12, 2, 0, 2.6, 0), 0], [cil(0.05, 0.05, 2.6, 8, -2.9, 1.3, -0.9), 1], [cil(0.05, 0.05, 2.6, 8, 2.9, 1.3, -0.9), 1], [cil(0.05, 0.05, 2.6, 8, -2.9, 1.3, 0.9), 1], [cil(0.05, 0.05, 2.6, 8, 2.9, 1.3, 0.9), 1], [caixa(3.5, 0.08, 0.45, 0, 0.5, -0.65), 2]]);
  var m = new T.Mesh(geo, [M.branco, M.cinza, fosco("#7a5a3a")]); m.castShadow = true; g.add(m);
  var fundo = new T.Mesh(caixa(5.8, 2.0, 0.04, 0, 1.45, -0.95), vidro); g.add(fundo);
  var placa = new T.Mesh(caixa(0.05, 0.6, 0.6, 3.3, 2.6, 0.9), new T.MeshBasicMaterial({ color: "#1f5ea8", toneMapped: false })); g.add(placa);
  return g;
};
MOD.lixeira = function () { var m = new T.Mesh(cil(0.22, 0.2, 0.8, 10, 0, 0.4, 0), pintura("#2f7d61")); m.castShadow = true; return m; };
/* motocicleta com piloto */
var MOTO = (function () {
  var r = new T.TorusGeometry(0.29, 0.075, 8, 20);
  var rodas = juntar([[r.clone().translate(-0.68, 0.32, 0), 0], [r.clone().translate(0.7, 0.32, 0), 0], [cil(0.16, 0.16, 0.08, 10, -0.68, 0.32, 0, "z"), 1], [cil(0.16, 0.16, 0.08, 10, 0.7, 0.32, 0, "z"), 1]]);
  var corpo = juntar([[perfil([["m", -0.75, 0.62], ["l", -0.35, 0.95], ["l", 0.35, 1.0], ["l", 0.62, 0.86], ["l", 0.3, 0.5], ["l", -0.3, 0.5]], 0.34, 0.05), 0],
    [caixa(0.62, 0.1, 0.3, -0.35, 0.98, 0), 1], [cil(0.025, 0.025, 0.7, 6, 0.55, 0.62, 0, null), 2], [cil(0.02, 0.02, 0.6, 6, 0.55, 1.05, 0, "z"), 2], [caixa(0.08, 0.12, 0.18, 0.66, 0.92, 0), 3]]);
  return { rodas: rodas, corpo: corpo };
})();
MOD.moto = function () {
  var g = new T.Group(), cor = CORES_CARRO[Math.floor(Math.random() * CORES_CARRO.length)];
  g.add(new T.Mesh(MOTO.rodas, [M.pneu, M.cinza]));
  var c = new T.Mesh(MOTO.corpo, [pintura(cor), M.preto, M.cinza, M.farol]); c.castShadow = true; g.add(c);
  var p = MOD.pessoa({ capacete: ["#111", "#f5f5f5", "#c62828", "#1565c0"][Math.floor(Math.random() * 4)] }), u = p.userData;
  p.rotation.y = Math.PI / 2; p.position.set(-0.3, 1.02 - u.alt, 0);
  u.pernas.forEach(function (pp) { pp.coxa.rotation.x = -1.25; pp.canela.rotation.x = 1.5; });
  u.tronco.rotation.x = 0.3; u.bracos.forEach(function (b) { b.rotation.x = -1.1; });
  g.add(p); g.userData = { L: 2.2, W: 0.8, lant: M.lanternaBase.clone() }; return g;
};
MOD.juntar = juntar; MOD.caixa = caixa; MOD.cil = cil;
window.MOD = MOD;
})();
