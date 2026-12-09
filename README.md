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
audio/                  Narrações (não incluídas, ver abaixo)
```

## Arquivos de áudio

As narrações `audio/narracao.mp3`, `audio/narracao2.mp3` e `audio/narracao3.mp3` (7 a 9 MB cada) **não estão neste repositório**, porque excedem o limite de download da ferramenta usada na exportação. Para ativar a narração, copie esses três arquivos para a pasta `audio/`. Sem eles, o simulador funciona normalmente, apenas sem áudio.

## Autoria

Trabalho acadêmico da disciplina URB2633, PUC-Rio. Os nomes dos alunos e dos professores orientadores podem ser configurados na aba **Documentos** do simulador.
