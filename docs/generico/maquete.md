# Maquete 3D gerada a partir do cenário

Branch: `generico/maquete` (a partir de `generico/fase-2`)

## O que mudou

- O botão **▶ Maquete 3D** do simulador monta os dados da maquete na hora, a partir do cenário aberto. Isso é feito pelo `maquete_gerar.js`.
- Os dados são guardados no navegador (chave `biogas_maquete_dm_v1`), e a maquete abre com `maquete/index.html?dm=sim`.
- **Santa Cruz:**
  - o projeto passa a seguir o cenário: lotes, estruturas, acessos, cabo MT, portão, pontos, digestores, setores e paradas de coleta, e os números de energia (CHP, biogás, gasômetro, FV);
  - o entorno (vias, avenida, casas, canais, APP, cessão) continua o do arquivo original, feito com os dados da prefeitura.
- **Regiões criadas no assistente:**
  - a maquete é montada inteira para a região: avenida de acesso, vias do OpenStreetMap, cursos d'água com faixa de APP, áreas residenciais e casas;
  - a avenida é a via escolhida no assistente, estendida até ter pelo menos 320 m de cada lado da entrada, para caber o cruzamento, os pontos de ônibus e o tráfego;
  - as casas são distribuídas nas áreas residenciais, a cada 15 × 16 m, ou uma por quadra de 25 m de edificações do OSM. Ficam longe das vias e fora dos lotes, com no máximo 2.500 casas;
  - o botão da maquete volta a aparecer nessas regiões.
- **Sem `?dm=sim`**, a maquete abre exatamente como antes, com o projeto adotado de Santa Cruz. A apresentação guiada continua usando essa versão.
- **Textos da maquete:**
  - o nome da avenida, o título, o letreiro da usina e as metas de resíduo e biogás vêm do cenário;
  - o texto "Valores" da aba Premissas mostra os números do cenário.
- **Correção:** o painel de vagas de recarga da frota não quebra mais quando há menos de 4 caminhões. Antes, uma região com 1 setor parava a simulação.

## O que continua do projeto-base

- Bateria (BESS 500 kWh / 250 kW), carregadores e caminhões (180 kWh, 1,05 kWh/km) são parâmetros da maquete e não do cenário.
- O layout interno do lote da usina (vias internas, vagas) é o do lote de 160 × 120 m.
- O terreno é plano.
- O cruzamento semaforizado e os pontos de ônibus são montados pela mesma regra de Santa Cruz, relativa à entrada na avenida.
- O tráfego da avenida usa fluxos ilustrativos.

## Testes

Feitos em Chrome sem tela com WebGL por software (`docs/generico/teste/maquete_teste.py` e `maq_longo.py`):

- Maquete original, sem `?dm`: abre como antes, sem erros.
- Santa Cruz gerada pelo simulador: abre sem erros, com o título do cenário (CHP 150 kWe, FV 562 kWp, 4 caminhões). Rodou de 06h a 09h a 900× sem erros.
- Região nova (Goiânia, fuso 22S), com avenida, vias, córrego com APP, área residencial e 828 casas: abre sem erros. Rodou de 06h a 10h40 a 900×, com o caminhão saindo, coletando 0,48 t e voltando para recarga.
- Simulador: cálculo, abas e documentos de Santa Cruz iguais aos da Fase 2.
