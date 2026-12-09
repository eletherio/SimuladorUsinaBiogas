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
index.html              Aplicação completa (HTML + CSS + JS)
dados.json              Dados do projeto: área, parâmetros técnicos, eixo do canal etc.
rotas_viarias.json      Rotas viárias usadas na análise de acesso
base/
  sentinel2_regiao.jpg  Imagem Sentinel-2 da região
  ortofoto/{z}/{x}/{y}.webp  Tiles de ortofoto (zoom 12 a 16)
maquete/                Modelos e texturas da maquete 3D (Three.js)
audio/                  Narração da apresentação guiada
```

## Áudio da apresentação

A apresentação guiada (botão **🎧 Ouvir**) usa a narração `audio/narracao3.mp3`, já incluída. As narrações antigas (`narracao.mp3` e `narracao2.mp3`) não são usadas pelo simulador e não estão no repositório.

## Autoria

Trabalho acadêmico da disciplina URB2633, PUC-Rio. Os nomes dos alunos e dos professores orientadores podem ser configurados na aba **Documentos** do simulador.
