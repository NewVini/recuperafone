# Mapa das telas e plano do novo design system

Levantamento de **tudo que tem interface** no Recuperafone, feito para trocar o visual de todas as
telas de uma vez. Números medidos no código em 18/12/2026.

---

## 1. Como o visual é montado hoje

```
design/*.dc.html  ──(tools/dc2tsx.py)──>  frontend/src/views/*.tsx   (JSX, só layout)
                                                    ^
                                                    │ recebe dados
                                          frontend/src/screens/*.tsx (estado, API, SSE, modais)
                                                    │
                                          frontend/src/components/*  (o que é grande demais p/ view)

CSS (concatenado em dist/app.css pelo build.mjs, nesta ordem):
  fonts.css → base.css → screens.css → app.css → ui.css → fields.css
```

Três coisas importantes antes de qualquer plano:

**O pipeline do design está congelado.** O último commit em `design/` é de 02/12; `views/` foi
editado à mão até 17/12. Na prática `views/` virou a fonte da verdade e `design/*.dc.html` +
`frontend/src/screens/_gen/` (33 arquivos, ~9.000 linhas) são **código morto** — `_gen` não é
importado em lugar nenhum. O design system novo entra em `views/` e no CSS, não no `design/`.

**Os tokens estão duplicados 33 vezes.** `screens.css` tem um bloco por tela
(`.rf.s-Web-Painel{...}` + `.rf.s-Web-Painel.claro{...}`) e **todos declaram as mesmas 20
variáveis**, quase sempre com os mesmos valores. É o ponto de alavanca: um único bloco compartilhado
muda as 33 telas.

**O problema não era o vidro: eram cinco paletas paralelas.** A classe `.g` aparece 351 vezes no
JSX, mas o `ui.css` já a achatava em tempo de execução — as telas **já renderizavam opacas**. O que
havia de verdade eram cinco conjuntos de variáveis dizendo a mesma coisa, cada um com o seu cinza
para "card": `--glass/--gb` (33 telas geradas), `--ui-*` (camada de achatamento), `--sp-*` (Plano e
cobrança, Equipe, Disparos), `--cv-*` (Conversas) e `--sa-*` (admin do SaaS). Cada família de tela
inventou a própria superfície — é por isso que nada parecia do mesmo produto.

---

## 2. Telas da loja (SPA)

Abaixo de 1024 px usa a coluna "mobile"; de 1024 px pra cima, a "web". `WebSidebar` é o menu único
de todas as telas web; `MobileTabBar` é a barra de baixo no celular.

| # | Rota | Mobile | Web | Classe de tema | Peso |
|---|---|---|---|---|---|
| 1 | `/login` | `views/Login` | `views/WebLogin` | `s-Login` / `s-Web-Login` | leve |
| 2 | `/cadastro` | `views/Cadastro` | `views/WebCadastro` | `s-Cadastro` / `s-Web-Cadastro` | leve |
| 3 | `/onboarding/plano` | `views/OnbPlano` | `views/WebOnboarding` (1 tela, 5 passos) | `s-OnbPlano` / `s-Web-Onboarding` | médio |
| 4 | `/onboarding/chip` | `views/OnbChip` | idem | `s-OnbChip` | médio |
| 5 | `/onboarding/estoque` | `views/OnbEstoque` | idem | `s-OnbEstoque` | médio |
| 6 | `/onboarding/ia` | `views/OnbIA` | idem | `s-OnbIA` | médio |
| 7 | `/onboarding/pronto` | `views/OnbPronto` | idem | `s-OnbPronto` | leve |
| 8 | `/painel` | `views/Main` | `components/Hud` (505 l.) | `s-Main` / `s-Web-Painel` | **pesado** |
| 9 | `/conversas` | `views/Conversas` | `views/WebConversas` + `Messages` (293 l.) | `s-Conversas` / `s-Web-Conversas` | **pesado** |
| 10 | `/conversas/:id` | `views/Chat` | (a web é a mesma de cima, em 3 colunas) | `s-Chat` | **pesado** |
| 11 | `/clientes` | `views/Clientes` | `views/WebClientes` | `s-Clientes` / `s-Web-Clientes` | médio |
| 12 | `/clientes/:id` | `views/Cliente` | `views/WebCliente` | `s-Cliente` / `s-Web-Cliente` | médio |
| 13 | `/estoque` | `views/Estoque` | `views/WebEstoque` + `ProductSheet` | `s-Estoque` / `s-Web-Estoque` | médio |
| 14 | `/filas` | JSX próprio | JSX próprio | `s-Filas` / `s-Web-Filas` | **pesado** |
| 15 | `/galeria` | JSX próprio + `MediaLibrary` | idem | empresta `s-Filas` | médio |
| 16 | `/config` | `views/Config` | `views/WebConfig` | `s-Config` / `s-Web-Config` | **pesado** |
| 17 | `/assinatura` | `components/Subscription` (473 l.) | idem | `s-Assinatura` / `s-Web-Assinatura` | **pesado** |
| 18 | `/equipe` | JSX próprio | idem | empresta `s-Assinatura` | médio |
| 19 | `/disparos` e `/disparos/:id` | `screens/disparos.tsx` (852 l.) | idem | empresta `s-Assinatura` | **pesado** |
| 20 | `/perfil` | `views/Perfil` | `views/WebPerfil` | `s-Perfil` / `s-Web-Perfil` | médio |

**Abas dentro das telas** (não têm rota, mas são telas de verdade pra quem usa):

- `/filas` → **Fluxograma** (`FlowBuilder`, 439 l.) e **Visualizar funil** (`FlowBoard`, 194 l.)
- `/config` → WhatsApp e horário · Assistente de IA (`AIConfigPanel`) · Áudios (`AudioLibrary`) ·
  Respostas rápidas · Integrações (`Agenda`) · Logo da loja (`StoreLogoCard`) — **6 abas**
- `/disparos` → quadro kanban em 4 colunas (Rascunho, Em andamento, Pausado, Concluído) + modal da campanha

As telas 15, 18 e 19 **emprestam o bloco de token de outra tela** porque foram feitas depois que o
`screens.css` congelou. Isso confirma na prática que o lugar certo dos tokens é um bloco só.

---

## 3. Telas do admin da plataforma

Sem variante mobile: a mesma tela em qualquer largura. `AdminSidebarOverview` / `AdminSidebarDetail`
são os menus.

| # | Rota | Arquivo | Classe de tema |
|---|---|---|---|
| 21 | `/admin` e `/admin/lojas` | `views/Admin` (360 l.) | `s-Admin` |
| 22 | `/admin/lojas/:id` | `views/AdminLoja` (241 l.) | `s-Admin-Loja` |
| 23 | `/admin/chips` | `views/AdminChips` | `s-Admin-Chips` |
| 24 | `/admin/faturas` | `views/AdminFaturas` | `s-Admin-Faturas` |
| 25 | `/admin/cobranca` | `screens/adminSaas.tsx` | empresta `s-Admin-Faturas` |
| 26 | `/admin/planos` | idem | idem |
| 27 | `/admin/assinaturas` | idem | idem |
| 28 | `/admin/cupons` | idem | idem |
| 29 | `/admin/afiliados` | idem | idem |
| 30 | `/admin/seguranca` | `screens/adminSecurity.tsx` (491 l.) | idem |
| 31 | `/admin/infra` | idem | idem |

As telas 25–31 já usam um visual próprio e consistente (`Shell` + `Drawer` + `sa-*`), diferente das
21–24, que ainda são as geradas do design. São **dois dialetos convivendo dentro do admin**.

---

## 4. Interface fora do SPA

| # | O quê | Arquivos | CSS |
|---|---|---|---|
| 32 | Página de vendas | `frontend/landing/index.html` (374 l.) | `landing.css` próprio, 379 l. |
| 33 | Programa do Windows — tela inicial | `desktop/web/inicio.html` | `inicio.css` próprio |
| 34 | Extensão do Chrome — popup | `extension/popup.html` | `popup.css` próprio |

Esses três **não compartilham token nenhum** com o painel. Se a marca mudar de cor, mudam à mão.

---

## 5. Modais, gavetas e painéis

Sem rota própria, mas cada um é uma superfície que o design system precisa cobrir:

- **Base:** `Modal` (centralizado), `Drawer` do admin (lateral), `Hud` (painel web inteiro)
- **Loja:** QR do chip, 2FA no login, entrar com código no WhatsApp, editar cliente, nova resposta
  rápida, alterar senha, convidar atendente, ficha do produto, transferir conversa, etiquetas,
  anotações, gravador de voz, seletor de lista, notificações, novidades da versão, modal da campanha
- **Admin:** plano, cupom, afiliado, assinatura da loja, bloquear/liberar IP, novo administrador,
  segredo gerado

São ~20 superfícies. Hoje cada grupo tem o seu estilo (`modal`, `sa-drawer`, `dpm`, `tr-pop`, `tag-pop`).

---

## 6. Contagem final

| | |
|---|---|
| Telas da loja (mobile + web) | **20 rotas**, 35 arquivos de tela |
| Telas do admin | **11** |
| Fora do SPA | **3** |
| Abas internas que valem como tela | **~12** |
| Modais e gavetas | **~20** |

### Depois das oito ondas

| | antes | depois |
|---|---|---|
| Paletas em paralelo | 5 (painel, `ui`, `sp`, `cv`, `sa`) + 3 fora do SPA | **1** (`tokens.css`) |
| Linhas de CSS | 3.737 | **2.813** |
| `screens.css` | 429 linhas, 387 regras por tela | **103 / 39** |
| Estilos inline no `src` | 3.763 | **1.192** |
| Usos de `var(--token)` | ~3.500 | **6.658** |
| Botões diferentes | `.btn` + `.ds-btn` + relevo 3D em 3 camadas | **um** |
| Famílias de chave liga/desliga | 7 marcações à mão | **`.ds-sw`** |

Os 1.192 estilos inline que ficaram são **layout** — `flex`, `grid`, largura, `minWidth: 0` —,
não aparência. Aparência saiu para as peças e para os tokens.

---

## 7. O que as referências pedem

Lendo as seis imagens (Haulix e Skymetrics), o que define o visual delas:

| Elemento | O que a referência faz | O que temos hoje |
|---|---|---|
| Fundo | quase preto chapado, sem textura | `#070908` chapado — **igual** |
| Superfície | card opaco um tom acima do fundo, borda de 1 px fininha | `.g` com granulado e gradiente em 351 lugares |
| Acento | lima/oliva (`#D7F56C`), usado só em 1 botão por tela | verde `#2BD97C`, uso parecido |
| Raio | 16–20 px nos cards, 999 px nos chips | 12 valores diferentes, 323 ocorrências cravadas no JSX |
| Chip de status | bolinha + texto, 11 px, fundo bem fraco da cor | já existe, sem padrão único |
| Card de indicador | título pequeno, número grande, variação ao lado, mini-gráfico embaixo | existe em Disparos e no Hud, cada um do seu jeito |
| Barra superior | pílulas de métrica (ícone + rótulo + número) | só o Hud tem algo parecido |
| Menu lateral | trilho só de ícones, flutuante, item ativo em pílula | `WebSidebar` recolhe pra ícones — **perto** |
| Densidade | muita informação, pouco espaço vazio, tipografia 11–13 px | 13 px e 12 px são os tamanhos mais usados — **igual** |
| Gráficos | gauge, rosca, sparkline, barra segmentada | sparkline e barra existem; gauge e rosca só no Hud |

A distância não é grande. **O que separa o nosso visual do das referências é a textura do `.g` e a
falta de um padrão único de card, chip e raio** — não a paleta nem a densidade.

---

## 8. Onde está o custo real

Medido, não estimado:

| Medida | Número | O que significa |
|---|---|---|
| Cores cravadas em hex no JSX vivo | **24** | ótimo: a cor já passa por `var(--*)`, então trocar token chega em quase tudo |
| `backdrop-filter` no CSS | 77 | o vidro a remover |
| `gradient(` no CSS | 54 | idem |
| `var(--glass*)` no CSS | 102 | idem |
| `className="g"` no JSX | 351 | decidir: redefinir `.g` (barato) ou trocar classe a classe (caro) |
| `div.glow` no JSX | 97 | o brilho de fundo a remover |
| `borderRadius` cravado no JSX | 323, em 12 valores | **não** se resolve com token: precisa de varredura |
| `fontSize` cravado no JSX | ~620, em 14 valores | idem |
| `style={{` no JSX | 3.763 | herança do gerador; é o que trava a mudança |
| Variáveis de cor declaradas no CSS (antes da Onda 1) | ~800 em 5 paletas | viraram **1 bloco de 145 linhas** |

**Conclusão:** cor e tema trocam fácil (um bloco de token). Raio, tipografia e espaçamento **não**,
porque estão cravados inline em 3.763 lugares. Esses dois grupos têm custos muito diferentes e
merecem decisões separadas.

---

## 9. Decisões tomadas (18/12/2026)

| Decisão | Escolha |
|---|---|
| Cor de acento | **Manter o verde `#2BD97C`** da marca. A troca fica em superfície, card, chip e raio. |
| Tema claro | **Manter os dois temas.** Toda peça nova nasce com escuro e claro. |
| Profundidade | **Pele + varredura completa.** Entram também os 323 `borderRadius`, ~620 `fontSize` e os 3.763 `style={{}}` inline. |
| Mobile | **Tudo junto.** Web e celular na mesma passada, tela por tela. |

É o escopo máximo dos quatro. O ganho é um sistema de verdade: depois disso, mudar raio,
espaçamento ou tipografia do produto inteiro custa uma linha.

---

## 10. Ordem de execução

### Onda 0 — limpar o terreno · sem mudança visual · **FEITA**
- [x] Apagados `frontend/src/screens/_gen/` — 33 arquivos, 9.524 linhas, nenhum import no app
- [x] `design/` fica como referência histórica e fonte da marca (`design/marca/`)
- [x] `tools/dc2tsx.py` **travado**: rodá-lo sobrescreveria o `screens.css` e traria a paleta antiga
      de volta, então agora exige `--sobrescrever` e explica o porquê
- [x] `design-qa/ref/*.png` é referência vencida. Não está em script do `package.json` nem em CI,
      então não quebra nada sozinho

### Onda 1 — fundação · muda as 49 telas de uma vez · **FEITA**
- [x] `frontend/src/styles/tokens.css`: um bloco `.rf` e um `.rf.claro` com **cor, superfície,
      raio, espaço, tipografia e sombra** — 145 linhas que substituem ~800 variáveis espalhadas
- [x] Entra no `build.mjs` logo depois do `base.css`
- [x] `screens.css`: **66 blocos de paleta removidos**; ficaram as 418 regras de layout
- [x] `app.css`: `--sf*`, `--pu`, `--cv-*`, `--sa-*` e `--sp-*` de superfície saíram
      (os balões da conversa e as cores dos gráficos continuam lá, que são semântica)
- [x] `ui.css`: o bloco de 34 variáveis saiu; ficaram só as regras de componente
- [x] `.g` virou superfície plana de uma linha; `.glow` escondida
- [x] As cinco famílias viraram apelidos da escala nova, então nenhuma regra existente quebrou

**Como ficou:** `npx tsc --noEmit` passa, `node frontend/build.mjs` passa, 19 capturas em escuro e
claro (web e celular) sem erro de página, conferidas contra a versão anterior.

**A única mudança visível:** bordas que eram brancas sobre branco no tema claro (`var(--gb)`,
38 usos inline no JSX) agora aparecem, porque `--gb` deixou de ser `rgba(255,255,255,.9)` e virou
a borda de verdade. Os filtros de Clientes, por exemplo, ganharam contorno — era assim que o
desenho já pedia; o vidro é que escondia.

### Onda 2 — as peças · `frontend/src/styles/components.css` · **FEITA**
Prefixo `.ds-`. Nenhuma cor, raio ou tamanho literal: tudo sai dos tokens.
- [x] `.ds-card` (+ `.tight`, `.flush`, `.raise`) e `.ds-card-h` com título e ações
- [x] `.ds-chip` — bolinha + palavra, nas seis cores de estado, com contador
- [x] `.ds-kpi` e `.ds-kpis` — rótulo, número, `.ds-delta` de variação, rodapé
- [x] `.ds-stat` e `.ds-stats` — as pílulas de métrica da barra de cima
- [x] `.ds-spark` (mini-gráfico com linha de base) e `.ds-meter` (barra de uso)
- [x] `.ds-btn` — primário, secundário, fantasma, perigo, pequeno, só ícone
- [x] `.ds-tabs` — pílulas de aba e filtro
- [x] `.ds-tbl` — tabela sem zebra, divisória fina, hover na linha
- [x] `.ds-note` — faixa de aviso nas quatro cores
- [x] `.ds-head` — cabeçalho de tela; `.ds-empty` — estado vazio
- [x] Celular: abaixo de 1024 px o card encosta mais e o número diminui

Renderizadas e conferidas nos dois temas (`design-qa/out/onda2/`). Ainda **não estão em uso**:
entram tela a tela nas ondas 3 a 7. A falha que o teste pegou foi do próprio teste — a CSP do
painel barra `style=""` inline, e o React escapa disso porque escreve pelo CSSOM.

### Onda 3 — a varredura dos valores · **FEITA**
A varredura não foi tela a tela: foi por codemod, no produto inteiro de uma vez. Era o único jeito
honesto de tratar 3.763 estilos inline sem quebrar nada pelo caminho.

| Passo | Valores | Resultado |
|---|---|---|
| Raio e tamanho de fonte | **1.881** em 43 arquivos | 12 raios → 6 degraus; 14 tamanhos → 9 |
| Espaçamento (gap, padding, margin) | **2.151** em 46 arquivos | 6/7/9/10/11/13 px → escala de base 4 |
| Peso da fonte | **1.110** em 48 arquivos | 500/600/700/800 → `--w0` a `--w3` |
| **Total** | **5.142** | **8.636** usos de token no projeto |

Regras que a varredura respeitou:
- nenhum valor andou **mais de 2 px**;
- raio e espaçamento de **até 3 px ficaram literais** — ali é barra fina, ponto e aperto de
  propósito, e arredondar 2 px para 6 px viraria bolha;
- peso 400 e 900 ficaram literais: são exceção, não escala;
- `width`, `height`, `top` e `left` **não** foram tocados: são layout, não design system.

Cada passo fechou com `tsc --noEmit`, `node frontend/build.mjs` e 19 capturas em escuro e claro,
web e celular, comparadas pixel a pixel com o passo anterior. Nenhum erro de página.

**Efeito colateral bom:** com a tipografia um pouco menor, a barra de cima do Painel passou a caber
numa linha só, com as pílulas de métrica ao lado do título — exatamente o que as referências fazem.

**Um defeito achado de quebra:** a amostra de cor do seletor de tema, em Perfil, mostrava `#DCE0DE`
quando o fundo claro já era `#E6EAE8`. Quem escolhia o tema via uma cor que não era a da tela.

---

### Onda 3.5 — a última duplicação do CSS · **FEITA**
O `screens.css` ainda carregava **23 peças genéricas repetidas em cada uma das 33 telas** —
348 regras palavra por palavra iguais: link, tabela, `th`, `td`, campo, botão, pílula, item de
menu. Viraram uma cópia só, num bloco no topo do arquivo; a tela que precisa de medida própria
continua sobrescrevendo logo abaixo, no bloco dela.

| | antes | depois |
|---|---|---|
| `screens.css` | 429 linhas | **103** |
| regras `.s-<Tela>` | 387 | **39** |

No mesmo passo, `.btn` e `.pill` passaram a ter o corpo de `.ds-btn` e `.ds-chip`: **um botão só e
uma pílula só** no produto inteiro. Com isso caiu o relevo 3D — a regra em `app.css` que levantava
o botão e a de `ui.css` que a anulava saíram juntas, e `.cv-send`, `.lp-btn` e `.rc-flow` ficaram
planos.

### Onda 4 — telas pesadas · **FEITA**
- [x] **Painel** — era a única tela que ainda falava a linguagem antiga, e falava alto: prismas de
      vidro, discos flutuando, plano de projeção inclinado, cartão que inclinava com o mouse,
      linhas de scan, cintilação, varredura de luz. Três camadas de enfeite empilhadas (3D,
      holograma e depois correções de desempenho para segurar o custo de tudo isso).
      Agora: colunas em pé sobre grade tracejada, funil em barras deitadas num trilho inteiro,
      minigráfico de área e linha, rosca de um arco por fatia, barras planas.
      `app.css` 2.070 → 1.915 linhas; `Hud.tsx` 505 → 422.
- [x] **Conversas e Chat** — o balão tinha degradê, reflexo no topo, 6 px de sombra, contorno
      interno e subia 2 px no hover; entrava girando em 3D. Agora é cor cheia, borda e uma
      entrada de 6 px
- [x] **Configuração** (web e celular) nas peças; a chave liga/desliga virou `.ds-sw`, uma só
- [x] **Disparos** já estava no padrão: conferido, nada a mudar

### Onda 5 — telas de rotina · **FEITA**
- [x] Clientes, Cliente, Estoque reescritos nas peças
- [x] Filas (fluxograma e funil), Galeria, Plano e cobrança, Equipe, Perfil: conferidos nos dois
      temas, já no padrão depois das ondas 1 a 3.5 — reescrever seria rotatividade sem ganho
- [x] Tabela do Estoque (web) sobrava 28 px e cortava a coluna Ações

### Onda 6 — entrada · **FEITA**
- [x] Entrar (web e celular) reescrito nas peças
- [x] Cadastro e os 5 passos do onboarding: a varredura das views geradas deu conta
- [x] Varredura nas 20 views geradas: 20 `<div className="glow">` (o nó só ocupava DOM),
      17 rótulos de campo inline → `.ds-field`, **920 `{' '}` soltos** — em contêiner flex cada
      um vira um item anônimo e abre vão além do `gap`

### Onda 7 — admin · **FEITA**
- [x] As 11 telas de admin conferidas nos dois temas. Já estavam no padrão: cartão plano,
      tabela, pílula de estado, menu lateral. Nada a reescrever
- [x] `.btn` e `.pill` do admin passaram a ser os mesmos do resto (Onda 3.5)

### Onda 8 — fora do painel · **FEITA**
- [x] **Página de vendas**: tinha a própria paleta no `:root` — os mesmos valores com outros
      nomes. Agora o build concatena `tokens.css` no `landing.css`, o `<body>` ganhou `.rf` e o
      arquivo usa os nomes do sistema. Sobrou só `--f` no `:root`
- [x] As 5 imagens de produto e o cartão social mostravam o painel holográfico: refeitas
- [x] **Programa do Windows** e **popup da extensão**: não passam pelo build, então a paleta vive
      no arquivo — mas é a mesma, com os mesmos nomes e um comentário dizendo de onde veio.
      O popup estava *perto*, não igual (fundo `#0d110f` em vez de `#070908`, cartão `#151a17`
      em vez de `#101512`)

Cada onda fecha com `npx tsc -p frontend/tsconfig.json --noEmit`, `node frontend/build.mjs` e
captura de tela no escuro e no claro.
