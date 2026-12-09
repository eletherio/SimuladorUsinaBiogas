# Fase 0: separar o motor de cálculo dos dados de Santa Cruz

Branch: `generico/fase-0`

## Objetivo

Preparar o simulador para receber outras regiões sem mudar nada para quem usa a versão de Santa Cruz. O cálculo continua no `index.html`. O que é próprio do local passa a ficar num **pacote de região**, em `regioes/<id>/`.

## Resultado

- Santa Cruz é o pacote `regioes/santa-cruz/`, aberto por padrão.
- Outra região é aberta com `index.html?regiao=<id>`.
- **Teste de regressão: o resultado é idêntico byte a byte.** O teste abriu a página num Chrome sem tela, antes e depois da mudança, e comparou:
  - o resultado completo do cálculo (`R`) e o cenário inicial (`S`);
  - o texto das 11 abas;
  - todos os blocos do relatório técnico e da memória de cálculo.
- Um teste com uma região fictícia confirmou três coisas:
  - o nome, o PPU e o preço da terra vêm do pacote;
  - os cenários salvos ficam separados por região;
  - uma região inexistente mostra uma mensagem de erro.

## Estrutura

```
regioes/
  index.json                 lista de regiões disponíveis
  santa-cruz/
    regiao.json              identidade, UTM, mapa, parâmetros locais
    dados.json               área, geradores, lotes, vias, rede elétrica, grade multicritério, eixo do canal…
    rotas_viarias.json       rotas de coleta pelas vias
    base/                    Sentinel-2 + ortofoto IPP 2024 (só desta região)
```

## Formato do `regiao.json`

| Campo | Uso no simulador |
|---|---|
| `id`, `nome`, `nome_compacto`, `nome_curto`, `municipio`, `uf`, `local_documento` | Subtítulo, capas e rodapés dos documentos, slides, apresentação |
| `utm.fuso`, `utm.hemisferio`, `utm.rotulo` | Conversão UTM ↔ lat/lon (antes fixa no fuso 23S) e rótulos das coordenadas |
| `mapa.centro`, `mapa.zoom` | Enquadramento inicial do mapa |
| `arquivos` | Nomes dos arquivos de dados dentro da pasta |
| `base_mapa` | Imagem de fundo própria da região (opcional) |
| `setores_curtos` | Nomes dos setores de coleta na apresentação |
| `parametros.agua` | Chuva, manancial, PPU e coeficientes de cobrança, qualidade do rio |
| `parametros.solo` | Perfil do terreno e do solo, cheia de projeto, diques |
| `parametros.mananciais` | Mananciais e vazões de referência (Q95, Q7,10) |
| `parametros.cenario` | Valores iniciais do cenário: FV (kWh/kWp·d), cabo MT, terra (R$/m², cessão) |
| `armazenamento_legado` | `true` só em Santa Cruz: mantém as chaves antigas do navegador, para ninguém perder os cenários já salvos |
| `estudo_de_caso` | Marca a região com textos de estudo de caso próprios (ver pendências) |

## O que ainda está escrito para Santa Cruz no código

Estes trechos ficam para a **Fase 4 (saídas)**. Eles são texto corrido do estudo de caso e não afetam o cálculo:

- **Relatório técnico e slides:** seções sobre o imóvel da Aeronáutica, a Av. João XXIII, a APA da Orla da Baía de Sepetiba, o histórico de munições (Castilho, 2015), a ferrovia da Ternium e o Canal do Itá.
- **Apresentação guiada:** os passos e o diálogo da Ana e do Bruno.
- **Narração gravada** (`audio/narracao3.mp3`): específica de Santa Cruz.
- **Maquete 3D:** a cena (`maquete/dados_maquete.js`, cruzamento da Av. João XXIII).
- **Explicações e ajuda:** "Base Aérea", "comitê Guandu", "PPU (RH-II Guandu)", nota do Plano Guandu, cheia dos canais Guandu-Mirim e Itá.
- **Glossário e referências:** órgãos e normas do Estado do RJ (INEA, CONEMA, Lei 4.247/2003).
- **Padrões do código:** ainda têm os valores do RJ (chuva 1.100 mm, PPU etc.). O pacote os substitui, e na Fase 1 eles passam a ser valores nacionais genéricos.
- **Mapa:** `MODO_ARTEFATO = true` desliga os mapas online (Esri/OSM). A Fase 1 liga esses mapas no GitHub Pages.

## Próximo passo: Fase 1 (MVP manual)

- Mapa online (satélite e OpenStreetMap) para qualquer lugar do Brasil.
- Assistente "Nova região":
  - buscar o endereço;
  - desenhar o terreno;
  - posicionar os lotes;
  - digitar os dados que faltam.
- O pacote criado fica no navegador e pode ser exportado e importado como arquivo.
- Padrões nacionais no código e marcação da origem de cada dado (medido, oficial, estimado ou padrão).
