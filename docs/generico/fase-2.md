# Fase 2: busca automática de dados

Branch: `generico/fase-2` (a partir de `generico/fase-1`)

## O que entrou

O assistente "Nova região" ganhou o passo **3. Buscar dados**, logo depois do desenho do terreno. Ele busca os dados direto do navegador do visitante, em bases abertas e sem chave de acesso.

| Dado | Fonte | Área de busca | Uso no simulador |
|---|---|---|---|
| Vias | OpenStreetMap (Overpass API) | terreno + 1,5 km | Sugestão da via de acesso (a mais próxima); todas entram no critério P2 e no índice de vias |
| Edificações e áreas residenciais | OpenStreetMap | áreas residenciais: + 1,5 km; prédios: + 400 m | Prédios não residenciais (indústria, comércio, escola, igreja…) ficam de fora. Os demais viram quadras de 25 m. Entram em `residencial` (distância usina → casas) e em P1 |
| Cursos d'água | OpenStreetMap | terreno + 1,5 km | Faixa de APP pela largura do rio (Código Florestal, art. 4º: 30/50/100/200/500 m; sem largura: rio 50 m, córrego/canal 30 m). Entram em A4 (dentro da faixa = restrito; até 50 m além = 5), na camada de APP do mapa e no eixo de captação |
| Rede elétrica | OpenStreetMap (`power=line/minor_line`) | terreno + 3 km | Ponto de conexão sugerido (linha mais próxima) e critério P3 |
| Geradores de resíduo | OpenStreetMap: escolas, creches, hospitais, clínicas, supermercados, hortifrútis, atacados, feiras | raio de coleta escolhido (padrão 10 km) | Entram na aba 2 com tamanho padrão do estudo de caso. Usa o nº de leitos ou a capacidade quando o mapa informa |
| Cota do terreno e relevo | Copernicus DEM GLO-90 (Open-Meteo Elevation) | 10 × 10 amostras no terreno + 300 m | Cota média do terreno (perfil do solo) e critério A6 por classes relativas dentro do terreno (quantis 20/40/70 %) |
| Chuva e sol | ERA5 (Open-Meteo Historical Weather), 10 anos completos | centro do terreno | Chuva média anual (aproveitamento de chuva) e produção solar = radiação média × 0,80 (desempenho global do sistema FV) |

Todos os dados buscados podem ser revistos nos passos seguintes:
- **Via:** a sugestão é a via mais próxima do terreno, sem dar preferência a vias de serviço. Basta clicar em outra via cinza ou desenhar a via à mão.
- **Lotes:** a usina começa no centro do terreno e o eletroposto junto à entrada.
- **Energia e água:** a rede sugerida é a linha de energia mais próxima. As vazões (Q95, Q7,10) **não** são buscadas e continuam digitadas.
- **Geradores:** a tabela mostra um resumo por tipo e permite remover um tipo inteiro. A lista pode ser editada, e refeitórios industriais são marcados à mão.
- **Dados locais:** cada valor mostra se é *automático*, *digitado* ou *padrão*, com a fonte e o período.

Se uma fonte falhar (servidor ocupado, sem internet), o passo mostra "falhou" e o visitante segue em frente: o item fica com o valor padrão ou é desenhado à mão. O Overpass tenta um segundo servidor (kumi.systems) antes de desistir.

No simulador, o botão "dados: X de Y informados" mostra a origem de cada item e as atribuições das fontes abertas:
- OpenStreetMap: ODbL;
- Copernicus DEM: © DLR/Airbus;
- Open-Meteo: CC BY 4.0.

## Ajuste no motor de cálculo

- A área da célula da grade do multicritério usava a latitude de Santa Cruz (−22,92°), fixa no código. Agora ela usa `grade.lat_ref` quando o pacote informa. Santa Cruz não informa e continua com −22,92°.

## Testes

- **Santa Cruz:** resultado idêntico ao da Fase 1. Cálculo, abas e documentos ficaram iguais byte a byte.
- **Assistente com busca** (`docs/generico/teste/assistente_f2.py`):
  - as APIs foram respondidas com dados simulados no formato documentado de cada uma: Overpass JSON, `{"elevation": [...]}` do Open-Meteo e `daily` do arquivo histórico;
  - o teste percorreu os 9 passos e confirmou: via sugerida, rede a 221 m, 24 geradores (com duplicata removida), quadras residenciais sem os prédios industriais, cota, chuva de 1.530 mm e FV de 4,4 kWh/kWp·dia;
  - na região criada, o simulador abriu sem erros, com distância usina → casas, faixa de APP e A6 calculados.
- **Assistente com o Overpass fora do ar:** o passo mostra "falhou (HTTP 504)", o relevo e o clima continuam e o visitante desenha a via à mão.
- **Limitação do teste:** os servidores reais (Overpass, Open-Meteo) não puderam ser acessados do ambiente de teste. O primeiro uso no GitHub Pages é a validação com dados reais.

## Continua para a Fase 3

- Mangue, nascentes, campo salino, uso do solo e áreas protegidas (A1–A3, A5 e unidades de conservação).
- Regras de outorga e cobrança de água por estado (a aba Água ainda cita INEA e o Plano Guandu).
- Vazões de referência dos rios (ANA/HidroWeb).
- Trajetos de coleta pelas ruas (hoje: linha reta × fator 1,3).
