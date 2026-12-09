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

la, lo = -16.62125, -49.2985
ENT["via"] = [[-16.6195, -49.3100], [-16.6196, -49.2990], [-16.6197, -49.2850]]
ENT["viaNome"] = "Avenida Teste"
ENT["auto"] = {
  "vias": [{"nome": "Avenida Teste", "tipo": "secondary", "linha": ENT["via"]},
           {"nome": "Rua A", "tipo": "residential", "linha": [[-16.6180, -49.3050], [-16.6150, -49.3050]]},
           {"nome": "Rua B", "tipo": "residential", "linha": [[-16.6180, -49.3020], [-16.6150, -49.3020]]}],
  "resid": [[[-16.6185, -49.3060], [-16.6185, -49.3010], [-16.6150, -49.3010], [-16.6150, -49.3060], [-16.6185, -49.3060]]] +
           [[[-16.6250 - k*0.0003, -49.2960], [-16.6250 - k*0.0003, -49.29577], [-16.62477 - k*0.0003, -49.29577], [-16.62477 - k*0.0003, -49.2960], [-16.6250 - k*0.0003, -49.2960]] for k in range(6)],
  "redeLinhas": [[[-16.6190, -49.31], [-16.6190, -49.28]]], "redePts": [],
  "rios": [{"nome": "Córrego Teste", "tipo": "stream", "faixa": 30, "linha": [[-16.6240, -49.3030], [-16.6238, -49.2990], [-16.6245, -49.2950]]}],
  "elev": [[la + (i - 5) * 0.0005, lo + (j - 5) * 0.0005, 750 + i * 0.5] for i in range(10) for j in range(10)],
  "fontes": {"vias": "OSM", "rios": "OSM", "rede": "OSM", "resid": "OSM"}, "fontesLocais": {}, "locais": {}, "atribuicao": ["OSM"]}
ENT["rio"] = None
