# Simulador Usina de Biogás + Eletroposto

Simulador web interativo de uma usina de biogás integrada a um eletroposto, desenvolvido para a disciplina **URB2633 (PUC-Rio)**. A área de estudo fica na região de Santa Cruz / Itaguaí (RJ).

O simulador permite montar e comparar cenários: dimensionamento da usina, captação de água, perfil do terreno e do solo (cota de arrasamento e recalque, segundo a metodologia do Prof. Edson Falcão), rotas viárias, indicadores-chave (KPIs) com explicações detalhadas, maquete 3D e geração automática de documentos (relatório técnico, memória de cálculo e apresentação).

## Como executar

O simulador é um site estático: não precisa de build. Como ele carrega arquivos JSON e imagens, abra-o por um servidor local, e não com duplo clique no `index.html`:

```bash
python3 -m http.server 8000
```

Depois, acesse <http://localhost:8000> no navegador.

Também pode ser publicado diretamente pelo **GitHub Pages** (Settings → Pages → branch `main`, pasta raiz).

## Estrutura

```
index.html              Motor de cálculo e interface (HTML + CSS + JS)
regiao_assistente.js    Seletor de região e assistente "Nova região"
regioes/
  index.json            Lista de regiões disponíveis
  santa-cruz/           Pacote da região de Santa Cruz / Itaguaí (padrão)
    regiao.json         Identidade, fuso UTM, mapa e parâmetros locais
    dados.json          Área, geradores, lotes, vias, grade multicritério, eixo do canal etc.
    rotas_viarias.json  Rotas viárias usadas na análise de acesso
    base/               Sentinel-2 e ortofoto (zoom 12 a 16) da região
maquete/                Maquete 3D (Three.js); com ?dm=sim usa o cenário aberto no simulador
maquete_gerar.js        Monta a maquete 3D a partir do cenário (qualquer região)
audio/                  Narração da apresentação guiada
docs/generico/          Plano e registro da versão para qualquer região
```

## Regiões

Tudo o que é próprio do local fica num pacote em `regioes/<id>/`. Abra outra região com `index.html?regiao=<id>`. Sem o parâmetro, abre Santa Cruz. O formato do pacote está descrito em [docs/generico/fase-0.md](docs/generico/fase-0.md).

Para estudar outro terreno, use o seletor de região no topo → **＋ Criar nova região…**. O assistente desenha o terreno, a via, os lotes e os geradores no mapa e salva a região no navegador; o pacote pode ser baixado e importado em outro computador. Detalhes em [docs/generico/fase-1.md](docs/generico/fase-1.md). Depois de desenhar o terreno, o assistente busca sozinho vias, casas, rios, rede elétrica, geradores, relevo e clima em bases abertas (OpenStreetMap, Copernicus DEM, ERA5) – ver [docs/generico/fase-2.md](docs/generico/fase-2.md).

## Áudio da apresentação

A apresentação guiada (botão **🎧 Ouvir**) usa a narração `audio/narracao3.mp3`, já incluída. As narrações antigas (`narracao.mp3` e `narracao2.mp3`) não são usadas pelo simulador e não estão no repositório.

## Autoria

Trabalho acadêmico da disciplina URB2633, PUC-Rio. Os nomes dos alunos e dos professores orientadores podem ser configurados na aba **Documentos** do simulador.
