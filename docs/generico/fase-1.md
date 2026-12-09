# Fase 1: MVP manual (qualquer lugar do Brasil)

Branch: `generico/fase-1` (a partir de `generico/fase-0`)

## O que entrou

- **Mapas online:** no GitHub Pages e em servidor local, o mapa tem satélite (Esri) e OpenStreetMap.
  - Santa Cruz continua abrindo com a ortofoto própria.
  - No artefato do Claude, os mapas externos continuam desligados, porque lá eles são bloqueados.
- **Seletor de região** no topo:
  - lista as regiões do projeto (`regioes/index.json`) e as criadas no navegador;
  - cria uma região nova;
  - importa e baixa o pacote de uma região;
  - apaga uma região.
- **Assistente "Nova região"** (`regiao_assistente.js`), em 8 passos:
  1. Local: nome, município e UF, com busca de endereço pelo OpenStreetMap/Nominatim.
  2. Terreno: contorno desenhado no mapa, com a área em ha.
  3. Via de acesso: linha desenhada ao longo da rua ou estrada pública.
  4. Usina e eletroposto: clique para posicionar. As dimensões são editáveis e a frente fica voltada para a via.
  5. Energia e água (opcional): ponto da rede de média tensão e curso d'água, com nome, Q95 e Q7,10.
  6. Geradores: escolas, creches, hospitais/UPA, refeitórios e comércios marcados no mapa, com quantidade, kg/dia calculado e capacidade de projeto.
  7. Dados locais: chuva, produção solar, preço da terra, cota do terreno, cheia de projeto e preço da água. Cada valor fica marcado como *digitado* ou *padrão*.
  8. Revisão e criação.
- **Pacote no navegador:** a região criada é salva no `localStorage`, com a chave `biogas_regioes_locais_v1`.
  - O pacote tem o mesmo formato dos pacotes em `regioes/<id>/` e é aberto com `?regiao=local-…`.
  - Ele pode ser baixado e importado como `.json` (formato `biogas-regiao-v1`) para levar a região a outro computador.
  - Os cenários salvos ficam separados por região.
- **Origem dos dados:** o botão "dados: X de Y informados", no subtítulo, abre a lista do que foi desenhado, marcado, digitado ou deixado no padrão.
- **Região sem estudo de caso** (`estudo_de_caso: false`):
  - a apresentação guiada e a maquete 3D ficam ocultas, porque ainda descrevem Santa Cruz;
  - a aba Documentos mostra um aviso de que parte do texto corrido ainda é do estudo de caso.
- Ajustes gerais:
  - o fuso UTM passa a ser o do local (ex.: 22S em Goiânia);
  - o número de setores de coleta deixa de ser fixo em 4;
  - a legenda da cessão da Aeronáutica só aparece quando existe cessão;
  - KPI sem dado mostra "sem dados" em vez de ∞.

## Como o pacote de uma região nova é montado

| Item do `dados.json` | De onde vem |
|---|---|
| `aoi`, `aoi_ha` | Contorno desenhado |
| `vias`, `avenida` | Via desenhada |
| `frame_usina`, `frame_eletroposto` | Cliques, com frente voltada ao ponto mais próximo da via |
| `acesso_usina`, `passagem` | Ponto da via mais próximo de cada lote |
| `rede_eletrica_pts` | Ponto marcado. Sem ele, supõe a rede junto à entrada |
| `eixo_canal` | Curso d'água desenhado, em pontos a cada 10 m e blocos de 500 m |
| `geradores`, `params_geradores` | Geradores marcados, com quantidade própria por gerador e as taxas do estudo de caso |
| `params_processo` | Parâmetros técnicos gerais, que não dependem do local |
| `grade` (multicritério) | Grade de 0,0001°. A1–A6 ficam neutros (9), sem dados ambientais. P2 e P3 vêm da distância à via e à rede |
| `residencial`, `cessao`, `gj.*` | Vazios |

## Testes

- **Santa Cruz:**
  - o resultado do cálculo, o texto das 11 abas, o relatório e a memória de cálculo continuam idênticos byte a byte;
  - só o topo mudou, com o seletor de região.
- **Região criada por código** (Goiânia, fuso 22S, 5 geradores e curso d'água):
  - nenhuma aba deu erro;
  - o fuso, a captação pelo córrego e as verificações estão coerentes.
- **Assistente percorrido clicando**, como um visitante: os 8 passos foram concluídos, a região foi criada e o simulador abriu nela sem erros.

## O que ainda fica para as próximas fases

- **Fase 2 (busca automática):**
  - vias e prédios do OpenStreetMap;
  - geradores por tipo de estabelecimento (INEP e CNES);
  - relevo (MDE) para a cota e a elevação (A6);
  - clima.
- **Fase 3 (restrições e água):**
  - APP pela largura do rio, áreas residenciais e áreas protegidas;
  - a aba Água ainda cita INEA, Rio+Saneamento e o Plano Guandu, e precisa da regra de outorga e cobrança de cada estado.
- **Fase 4 (saídas):**
  - texto do relatório e dos slides gerado para a região;
  - apresentação e maquete genéricas.
