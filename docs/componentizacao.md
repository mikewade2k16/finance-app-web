# Componentizacao de UI

## Objetivo

Este documento define como a UI do projeto deve ser quebrada em componentes e como o HTML deve ser nomeado.

A meta e simples:

- reduzir repeticao de codigo
- deixar cada pagina menor e mais legivel
- padronizar botoes, cards e blocos
- facilitar manutencao, busca e evolucao visual

---

## Regras obrigatorias

### 1. Toda estrutura visual nova precisa de classe semantica

Toda tela, componente ou bloco novo precisa ter classe semantica no HTML e espelho no SCSS.

Padrao:

- raiz da pagina: `planning`, `calendar`, `budget`
- elementos internos: `planning_header`, `planning_summary`, `planning_month_card`
- variacoes: `planning_month_card--partial`, `planning_summary_stat--success`

Classes utilitarias podem complementar, mas nao substituem a estrutura semantica.

---

### 2. Se repetiu estrutura, vira componente

Quando um bloco visual aparece mais de uma vez, ou quando dois blocos sao muito parecidos, a implementacao deve sair da pagina e virar componente.

Regra pratica:

- repetiu HTML relevante 2 vezes: extrair
- mudou so texto, estado ou icone: usar `props`
- mudou so parte pequena: usar modificadores e `v-if`

Nao duplicar card, header, toolbar, item de lista, legenda, resumo ou bloco de status.

---

### 3. Componentes nascem no escopo da pagina

Antes de criar componente global, o componente nasce no contexto da pagina.

Padrao de pastas:

- componente especifico de uma rota: `app/components/planning/`
- componente transversal do app: `app/components/`

Fluxo:

1. extrair para a pasta da pagina
2. validar reuso real em outra tela
3. so depois promover para componente global

---

### 4. Botoes padrao

Os estilos base de botao continuam sendo estes:

- `btn-primary`: acao principal
- `btn-ghost`: acao secundaria, toolbar, navegacao local
- `btn-danger`: acao destrutiva
- `btn-sm`: modificador para acoes compactas
- `btn-icon`: botao quadrado de icone

Mesmo usando esses tokens, o HTML precisa de classe semantica propria do contexto:

- `planning_header_export btn-ghost`
- `calendar_filter_apply btn-primary`
- `settings_card_remove btn-danger`

---

### 5. Cards padrao

Os containers visuais base do projeto hoje sao:

- `card`: painel principal
- `card-sm`: painel compacto para telas densas
- `surface-panel`: item interno, bloco secundario, linha destacada

Assim como nos botoes, o card precisa de classe semantica do contexto:

- `planning_summary card`
- `planning_summary_stat surface-panel`
- `settings_card_item surface-panel`

---

### 6. Compact-first

Toda nova UI deve partir de uma logica de densidade controlada:

- usar o menor espacamento que mantenha leitura boa
- evitar altura sobrando em cards, headers e toolbars
- reduzir rolagem desnecessaria
- manter respiro visual so onde ele melhora hierarquia real

Regra pratica:

- dashboards, grids e paineis analiticos devem preferir `card-sm`
- itens internos devem preferir `surface-panel` compacto
- legends, status, toolbars e cards de resumo devem nascer enxutos
- antes de aumentar `padding` ou `gap`, validar se o bloco realmente precisa

Compacto nao significa apertado.
O objetivo e minimizar ruido visual sem perder clareza, alinhamento e hierarquia.

---

### 7. Estilo dinamico deve usar modificador ou CSS var

Evitar `:style` com regras completas de cor, borda e fundo espalhadas no template.

Preferir:

- classes modificadoras: `--partial`, `--planned`, `--danger`
- CSS vars em casos de largura, progresso ou valores de dados

Exemplos validos:

- largura de barra por `--planning-progress`
- largura de segmento por `--planning-segment-width`

Exemplos invalidos como padrao:

- montar string grande de `border-color`, `background-color` e `color` no template

---

## Inventario inicial

### Planejamento

A rota `/planning` passa a ser a primeira referencia visual de componentizacao.

Componentes criados:

- `PlanningHeader.vue`
- `PlanningSummaryStat.vue`
- `PlanningYearProgress.vue`
- `PlanningMonthCard.vue`
- `PlanningLegend.vue`

Responsabilidade da pagina:

- montar dados
- calcular estados
- compor componentes

Responsabilidade dos componentes:

- renderizar bloco visual
- aplicar classes semanticas
- receber variacoes por `props`

---

## Regra de reducao de linhas

Toda refatoracao de pagina deve buscar:

- menos markup repetido
- menos condicional espalhada no template principal
- menos regra visual inline
- menos altura desperdicada por espacamento exagerado

Se uma pagina continuar grande, ela so pode ser grande por causa de logica de dados, nao por repeticao de UI.

---

## Checklist para cada pagina

Antes de considerar uma pagina pronta, validar:

1. existe raiz semantica da pagina
2. os blocos internos tem nomes semanticos claros
3. itens repetidos viraram componentes
4. botoes e cards usam classe semantica + token visual
5. a densidade visual foi revisada com regra compact-first
6. estados visuais usam modificadores ou CSS vars
7. a pagina ficou menor e mais composicional depois da refatoracao
