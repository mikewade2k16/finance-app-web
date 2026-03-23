# Ã°Å¸â€™Â° Finance App Ã¢â‚¬â€ Plano de Desenvolvimento

## VisÃƒÂ£o Geral

App de finanÃƒÂ§as pessoais web (Nuxt 4 + localStorage) para controle mensal de gastos,
planejamento futuro e previsibilidade financeira.

**UsuÃƒÂ¡rios-alvo:** mk + ange (casal com gastos compartilhados e individuais)

---

## Stack Atual

| Camada | Tecnologia |
|--------|-----------|
| Framework | Nuxt 4 (compatibilityVersion: 4, srcDir: app/) |
| Estado | Pinia + localStorage |
| Estilo | Tailwind CSS + SCSS custom tokens |
| GrÃƒÂ¡ficos | Chart.js + vue-chartjs |
| Backend | Ã¢â‚¬â€ (localStorage, migrar futuramente) |

---

## Regras de Desenvolvimento

### 1. Componentes reutilizÃƒÂ¡veis (SEMPRE aplicar)
> **Se um elemento de UI ÃƒÂ© usado mais de uma vez, ou ÃƒÂ© muito parecido com outro, cria-se um componente.**
> Se a diferenÃƒÂ§a for pequena, usa-se `props` + `v-if` dentro do componente. **NÃƒÂ£o duplicar cÃƒÂ³digo de UI.**

Componentes existentes:
- `BaseModal.vue` Ã¢â‚¬â€ modal padrÃƒÂ£o com ESC para fechar, header/body via slots
- `ComboBox.vue` Ã¢â‚¬â€ select com busca e criaÃƒÂ§ÃƒÂ£o inline
- `ExpenseItem.vue`, `ExpenseGroup.vue` Ã¢â‚¬â€ items de despesa no mÃƒÂªs
- `AddExpenseModal.vue` Ã¢â‚¬â€ modal de adicionar despesa
- `MonthSummaryCard.vue` Ã¢â‚¬â€ card de resumo do mÃƒÂªs
- `DonutChart.vue`, `BarEvolutionChart.vue` Ã¢â‚¬â€ grÃƒÂ¡ficos

### 2. AdiÃƒÂ§ÃƒÂ£o inline (SEMPRE preferir sobre modal)
> **Sempre que for possÃƒÂ­vel adicionar um item via linha inline (sem abrir modal), fazer assim.**
> Isso deixa o app mais dinÃƒÂ¢mico e fluido. Modal sÃƒÂ³ quando o formulÃƒÂ¡rio for complexo demais para inline.
>
> PadrÃƒÂ£o inline: botÃƒÂ£o `+` exibe uma linha de input dentro da lista. Enter salva, Esc cancela.
> Pode adicionar N itens seguidos sem fechar o formulÃƒÂ¡rio.

### 3. Modais: ESC fecha, Enter confirma (PADRÃƒÆ’O)
> Todo modal deve usar `BaseModal` (ou implementar o mesmo comportamento):
> - **ESC** fecha sem salvar
> - **Enter** no ÃƒÂºltimo campo / botÃƒÂ£o principal confirma
> - Clicar no backdrop fecha

### 4. Cores e estilos: apenas CSS vars, nunca hardcoded
> Tailwind apenas para layout (gap, grid, flex, padding). **Cores sempre via CSS vars:**
> `var(--color-*)` ou classes semÃƒÂ¢nticas `s-*`, `c-*`, `bc-*`.
> Nunca `text-green-500`, `bg-red-100`, etc.

### 5. Duplicar mes: em lote com controle granular
> A duplicacao de mes deve permitir:
> - Duplicar para **um mes especifico** OU **daquele mes em diante** (lote)
> - No modo lote, o usuario pode **excluir meses individuais** da duplicacao
> - Meses sem dados: duplica direto
> - Meses com dados: mostra **confirmacao detalhada** listando cada mes afetado,
>   seus dados extras (lancamentos manuais, variaveis, entradas, pagos) e deixa
>   o usuario decidir mes a mes ou aceitar todos
> - Opcoes: "duplicar apenas para meses vazios" / "duplicar para todos (com confirmacao)"
> - Sempre marcar lancamentos duplicados como nao pagos

### 6. Temas customizados: multiplos temas com edicao em tempo real
> O usuario pode criar **multiplos temas** personalizados, cada um com:
> - **Nome** e **icone/emoji** escolhido pelo usuario
> - Todas as cores editaveis do sistema
> - O editor de cores deve usar um **popover/slide panel** (nao modal) para que
>   as alteracoes sejam visiveis em tempo real no app atras
> - As cores so sao salvas quando o usuario clica "Salvar" Ã¢â‚¬â€ antes disso e preview
> - Cada input de cor deve ter **campo hexadecimal editavel** alem do color picker nativo
> - Temas customizados sao salvos no localStorage como array

### 7. Modais nao podem clipar ComboBox
> O **overlay** (`.modal-backdrop`) recebe `overflow-y-auto`.
> O **dialog** (`.modal-dialog`) NÃƒÆ’O tem overflow.
> O ComboBox usa `position: absolute` e flutua livremente.

---

### 8. HTML e SCSS sempre com classes semanticas
> **Toda tela, componente ou bloco novo precisa ter classes semanticas no HTML e no SCSS.**
> Classes utilitarias podem complementar, mas **nao substituem** a estrutura semantica.
>
> Padrao:
> - a raiz do bloco recebe um nome claro: `calendar`, `wishlist`, `month_summary`, `expense_item`
> - elementos internos seguem o bloco: `calendar_header`, `calendar_body`, `calendar_button`, `calendar_day`, `calendar_event`
> - o SCSS do arquivo precisa espelhar esses nomes para manter leitura, manutencao e busca simples
> - evitar HTML novo com apenas `flex`, `grid`, `gap-*`, `p-*` sem uma classe semantica propria
>
> Exemplo:
> - se a pagina e um calendario: `calendar`
> - se for o cabecalho: `calendar_header`
> - se for uma parte especifica: `calendar_body`, `calendar_controls`, `calendar_button`

### 9. Massa de teste sempre versionada e bruta
> Toda pagina, feature ou relatorio novo que dependa de dados precisa atualizar a massa em `app/data/seed-finance-large.json`.
> A massa deve guardar apenas dados brutos: templates, lancamentos, entradas, datas, status, metas, wishlist e limites.
> **Nao salvar agregados prontos** no JSON: totais, somas, percentuais, rankings, relatorios, saldos consolidados e qualquer derivacao devem ser calculados pela aplicacao.
> Se uma nova tela precisar de um campo extra para teste, esse campo entra primeiro no JSON e o seed continua lendo desse arquivo.

### 10. Toda pagina precisa de guia de uso
> Cada pagina entregue precisa ter um arquivo `.md` em `docs/` explicando:
> - para que a pagina serve
> - quando usar
> - o que significa cada bloco, card, grafico, filtro e botao
> - o fluxo recomendado de uso
>
> A documentacao deve ser criada junto com a pagina, nao depois.
> Sempre que possivel, o `PLAN.md` deve apontar para esse guia.

### 11. Feature transversal tambem precisa de documentacao
> Quando uma entrega nova mexer em paginas existentes sem criar rota nova, registrar um `.md` em `docs/` explicando:
> - onde a feature aparece
> - o que cada bloco, atalho, automacao ou botao novo faz
> - como testar com a massa versionada
> - quais dados brutos do seed sustentam a validacao
>
> Isso evita perder contexto em fases que espalham comportamento por `/settings`, dashboard, `/budget`, `/month` e outras telas existentes.

### 12. Componentizacao guiada por semantica e reuso
> Toda refatoracao visual deve seguir o documento [docs/componentizacao.md](docs/componentizacao.md).
> A regra e:
> - toda estrutura nova precisa de classe semantica no HTML e no SCSS
> - toda repeticao de UI relevante vira componente
> - componentes especificos nascem em `app/components/<pagina>/`
> - componentes globais so aparecem quando o reuso for real em mais de uma tela
> - botoes e cards usam token visual existente (`btn-*`, `card`, `surface-panel`) com classe semantica do contexto
>
> Pagina de referencia inicial: `/planning`

### 13. Compact-first
> Toda tela e componente novo deve buscar densidade alta com leitura preservada.
> A regra e reduzir espaco desperdicado para evitar rolagem desnecessaria, sem deixar a UI apertada.
>
> Prioridades:
> - preferir `card-sm` e `surface-panel` em telas densas
> - reduzir gaps, paddings e alturas sobrando antes de criar novas secoes
> - manter negative space so onde ele melhora hierarquia
> - toolbar, filtros, legendas, cards de resumo e grids devem nascer compactos por padrao

## Modelo de Dados

### Card
```
id, name, person?, color?, dueDay?, closingDay?
  dueDay     Ã¢â€ â€™ dia que vence a fatura (1Ã¢â‚¬â€œ31)
  closingDay Ã¢â€ â€™ dia que fecha a fatura (1Ã¢â‚¬â€œ31)
```

### FixedTemplate (gastos fixos Ã¢â‚¬â€ templates mensais)
```
id, name, amount, category, active
  dueDay?      Ã¢â€ â€™ dia do mÃƒÂªs que vence o pagamento
  beneficiary? Ã¢â€ â€™ quem recebe: "Edilene", "Brisa Telecom"
  Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ cards:   cardId, person
  Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ fixed:   accountName, dueDay, beneficiary
  Ã¢â€Å“Ã¢â€â‚¬Ã¢â€â‚¬ loans:   lenderType, lenderCardId/lenderName,
  Ã¢â€â€š            totalInstallments, remainingInstallments, startMonthKey,
  |            remainingBalance, monthlyInterestRate,
  Ã¢â€â€š            dueDay, beneficiary
  Ã¢â€â€Ã¢â€â‚¬Ã¢â€â‚¬ variable: note
```

### IncomeTemplate (entradas fixas Ã¢â‚¬â€ templates)
```
id, name, amount, person?, active, startMonthKey (YYYY-MM), note?
  Aplica do mÃƒÂªs cadastrado em diante Ã¢â‚¬â€ NUNCA retroativamente.
```

### IncomeEntry (entradas variÃƒÂ¡veis Ã¢â‚¬â€ por mÃƒÂªs)
```
id, name, amount, person?, note?
  Hora extra, bico, devoluÃƒÂ§ÃƒÂ£o, etc.
```

### ExpenseEntry (sub-lanÃƒÂ§amentos acumulados)
```
id, amount, note?, date? (YYYY-MM-DD)
  Para gastos variÃƒÂ¡veis: Uber (12 + 23 + 34 = 69), Mercado, etc.
  expense.amount ÃƒÂ© recalculado como soma dos entries.
```

### Expense (lancamento mensal)
```
id, name, amount, category, paid, paidAt?
  paidAt (YYYY-MM-DD) guarda quando a conta foi quitada de fato
  Necessario para badges, calendario e leituras de vencimento
```

### MonthData
```
key (YYYY-MM), year, month
  expenses[]     Ã¢â€ â€™ lanÃƒÂ§amentos do mÃƒÂªs
  incomeEntries? Ã¢â€ â€™ entradas variÃƒÂ¡veis do mÃƒÂªs
  income?        Ã¢â€ â€™ compat legada (scalar)
  finalized?     Ã¢â€ â€™ mÃƒÂªs finalizado manualmente pelo usuÃƒÂ¡rio
```

### SpendingLimit
```
id, name, amount, category?, templateId?, alertAt (%)
  alertAt: avisa ao atingir X% do limite
```

### CategoryBudget
```
id, category, monthlyAmount, active, note?
  Orcamento mensal por categoria para planejamento e velocidade de gasto.
```

### Envelope
```
id, name, monthlyAllocation, category?, templateId?, active, note?
  Separacao de verba por finalidade livre, categoria inteira ou template especifico.
```

### WishlistItem
```
id, name, estimatedPrice, priority (low/medium/high)
  notes?, createdAt (YYYY-MM), purchased?
```

### SavingsGoal
```
id, name, targetAmount, currentAmount, targetDate? (YYYY-MM), notes?
```

### Categorias de despesas
| Chave | Emoji | DescriÃƒÂ§ÃƒÂ£o |
|-------|-------|-----------|
| `cards` | Ã°Å¸â€™Â³ | Faturas de cartÃƒÂ£o de crÃƒÂ©dito |
| `fixed` | Ã°Å¸ÂÂ  | Fixos (luz, ÃƒÂ¡gua, aluguel, internetÃ¢â‚¬Â¦) |
| `loans` | Ã°Å¸â€œâ€¹ | EmprÃƒÂ©stimos e parcelas |
| `variable` | Ã°Å¸â€ºâ€™ | VariÃƒÂ¡veis (Uber, mercado, deliveryÃ¢â‚¬Â¦) |

---

## PÃƒÂ¡ginas & Rotas

| Rota | PÃƒÂ¡gina | Status |
|------|--------|--------|
| `/` | Dashboard Ã¢â‚¬â€ mÃƒÂ©tricas, grÃƒÂ¡ficos, resumo atual | Ã¢Å“â€¦ Feito |
| `/planning` | Planejamento Ã¢â‚¬â€ visÃƒÂ£o anual com projeÃƒÂ§ÃƒÂµes | Ã¢Å“â€¦ Feito |
| `/budget` | Orcamento inteligente - teto por categoria, envelopes, velocidade e reserva | Feito |
| `/calendar` | Calendario Ã¢â‚¬â€ vencimentos, agenda semanal e alertas contextuais | Ã¢Å“â€¦ Feito |
| `/analytics` | Analises Ã¢â‚¬â€ relatÃƒÂ³rios avanÃƒÂ§ados, tendÃƒÂªncias e comparativos | Ã¢Å“â€¦ Feito |
| `/debts` | Dividas - timeline, payoff, simuladores e saude financeira | Feito |
| `/achievements` | Conquistas - badges do ciclo e score de saude financeira | Feito |
| `/income` | Entradas Ã¢â‚¬â€ fixas e variÃƒÂ¡veis por mÃƒÂªs | Ã¢Å“â€¦ Feito |
| `/month/:year/:month` | Detalhe do mÃƒÂªs com lanÃƒÂ§amentos | Ã¢Å“â€¦ Feito |
| `/settings` | Fixos e base do fluxo - templates mensais, cartoes, limites, importacao e dados de teste | Feito |
| `/themes` | Personalizar temas | Ã¢Å“â€¦ Feito |
| `/wishlist` | Compras futuras com prioridade e projeÃƒÂ§ÃƒÂ£o | Ã¢Å“â€¦ Feito |
| `/goals` | Metas de poupanÃƒÂ§a com progresso e projeÃƒÂ§ÃƒÂ£o | Ã¢Å“â€¦ Feito |

Guias atuais:
- `/settings` - ver [docs/settings-como-usar.md](docs/settings-como-usar.md)

---

## Roadmap

### Fase 1 Ã¢â‚¬â€ Base Ã¢Å“â€¦
- [x] Nuxt 4 + Pinia + Tailwind + localStorage
- [x] Cadastro de cartÃƒÂµes (+ dueDay, closingDay)
- [x] Templates de gastos fixos (+ dueDay, beneficiary)
- [x] Templates de parcelamentos (emprÃƒÂ©stimos)
- [x] CriaÃƒÂ§ÃƒÂ£o de meses com pull automÃƒÂ¡tico dos fixos
- [x] LanÃƒÂ§amentos mensais com marcar/pagar
- [x] ComboBox com busca e criaÃƒÂ§ÃƒÂ£o inline
- [x] 5 temas (dark, light, retro, matrix, cyberpunk)
- [x] Layout sidebar + header com CSS Grid
- [x] Sidebar toggle desktop + mobile

### Fase 2 Ã¢â‚¬â€ Entradas & Planejamento Ã¢Å“â€¦
- [x] IncomeTemplate Ã¢â‚¬â€ entradas fixas (salÃƒÂ¡rio, etc.)
- [x] IncomeEntry Ã¢â‚¬â€ entradas variÃƒÂ¡veis por mÃƒÂªs (inline)
- [x] ExpenseEntry Ã¢â‚¬â€ sub-lanÃƒÂ§amentos acumulados (Uber: 12+23+34)
- [x] SpendingLimit, WishlistItem, SavingsGoal (data model)
- [x] PÃƒÂ¡gina /income com select de mÃƒÂªs, ComboBox nome, inline entries
- [x] BaseModal Ã¢â‚¬â€ modal reutilizÃƒÂ¡vel (ESC fecha, Enter confirma)
- [x] RefatoraÃƒÂ§ÃƒÂ£o dos modais de fixos e entradas para a mesma base reutilizÃƒÂ¡vel
- [x] Planning: projeÃƒÂ§ÃƒÂ£o de gastos/entradas de meses sem dados
- [x] Planning: saldo anual (entradas Ã¢Ë†â€™ gastos) no resumo

### Fase 3 Ã¢â‚¬â€ PÃƒÂ¡gina do mÃƒÂªs melhorada Ã¢Å“â€¦
- [x] SeÃƒÂ§ÃƒÂ£o de entradas no mÃƒÂªs (fixas + variÃƒÂ¡veis) Ã¢â‚¬â€ MonthIncomeSection.vue
- [x] BotÃƒÂ£o `+` inline para sub-lanÃƒÂ§amentos variÃƒÂ¡veis (Uber: +R$12, +R$23Ã¢â‚¬Â¦) Ã¢â‚¬â€ ExpenseItem.vue
- [x] Alertas de limite ao aproximar do teto de categoria/template
- [x] GrÃƒÂ¡fico donut por categoria no mÃƒÂªs Ã¢â‚¬â€ DonutChart.vue integrado
- [x] Fechamento de cartÃƒÂ£o: info de closingDay e dueDay por cartÃƒÂ£o
- [x] Refatorar [year]/[month].vue em componentes (MonthIncomeSection, MonthSummaryCard, BaseModal)
- [x] MonthSummaryCard usa totalIncome (do store getter) em vez de scalar legado

### Fase 4 Ã¢â‚¬â€ Dashboard inteligente Ã¢Å“â€¦
- [x] Dashboard com mÃƒÂ©tricas do mÃƒÂªs atual (entradas, gastos, saldo via monthTotalIncome)
- [x] GrÃƒÂ¡fico de barras: evoluÃƒÂ§ÃƒÂ£o dos ÃƒÂºltimos 6 meses (com linha de entradas)
- [x] ProjeÃƒÂ§ÃƒÂ£o de fluxo de caixa (5 colunas: mÃƒÂªs atual + prÃƒÂ³ximos 4, com saldo acumulado)
- [x] Gastos vs limites por categoria (barras de progresso com alertAt)
- [x] "Melhor dia para comprar" baseado em closingDay dos cartÃƒÂµes (pÃƒÂ³s-fechamento = bom)
- [x] AnÃƒÂ¡lise histÃƒÂ³rica de gastos variÃƒÂ¡veis (top 6 recorrentes, mÃƒÂ©dia/mÃƒÂªs, tendÃƒÂªncia Ã¢â€ â€˜Ã¢â€ â€œ)
- [x] Dicas automÃƒÂ¡ticas (saldo +/Ã¢Ë†â€™, limites, cartÃƒÂµes, projeÃƒÂ§ÃƒÂ£o negativa, sem renda)

### Fase 4.5 Ã¢â‚¬â€ CorreÃƒÂ§ÃƒÂµes e finalizaÃƒÂ§ÃƒÂ£o de mÃƒÂªs Ã¢Å“â€¦
- [x] Bug fix: meses criados pela pÃƒÂ¡gina /income nÃƒÂ£o puxavam templates fixos (pullTemplates=false Ã¢â€ â€™ true)
- [x] `syncTemplates(monthKey)` Ã¢â‚¬â€ sincroniza templates faltantes em meses jÃƒÂ¡ existentes (ao navegar para o mÃƒÂªs)
- [x] `MonthData.finalized` Ã¢â‚¬â€ campo para marcar mÃƒÂªs como finalizado manualmente pelo usuÃƒÂ¡rio
- [x] BotÃƒÂ£o "Finalizar mÃƒÂªs" na pÃƒÂ¡gina de detalhe do mÃƒÂªs (toggle, com banner visual)
- [x] Planning mostra status "Finalizado" para meses marcados (verde, Ã¢Å“â€œ finalizado)
- [x] Bug fix: grÃƒÂ¡ficos nÃƒÂ£o renderizavam no dashboard (faltavam registros LineController, PointElement, LineElement, DoughnutController no chart.js)
- [x] Dicas/avisos do dashboard convertidos para pills compactas (menos destaque, nÃƒÂ£o ocupam toda a UI)

### Fase 5 Ã¢â‚¬â€ Novas pÃƒÂ¡ginas Ã¢Å“â€¦
- [x] /wishlist Ã¢â‚¬â€ compras futuras com prioridade, filtros, projeÃƒÂ§ÃƒÂ£o de quando serÃƒÂ¡ possÃƒÂ­vel comprar
- [x] /goals Ã¢â‚¬â€ metas de poupanÃƒÂ§a com progresso, projeÃƒÂ§ÃƒÂ£o, depÃƒÂ³sito inline, indicador "no prazo/atrasada"
- [x] Nav: links Wishlist e Metas no sidebar
- [x] Seed data: composable useSeedData com dados fictÃƒÂ­cios completos (cartÃƒÂµes, fixos, entradas, 6 meses, wishlist, metas)
- [x] BotÃƒÂ£o "Popular dados de teste" / "Limpar tudo" em Settings
- [x] Dashboard: se mÃƒÂªs atual finalizado Ã¢â€ â€™ mostra prÃƒÂ³ximo mÃƒÂªs como hero

### Fase 6 Ã¢â‚¬â€ Dashboard completo + grÃƒÂ¡ficos Ã¢Å“â€¦
- [x] Fix grÃƒÂ¡ficos do dashboard (imports explÃƒÂ­citos de `DonutChart` e `BarEvolutionChart` nas pÃƒÂ¡ginas que usam os componentes) Ã¢â‚¬â€ ver [docs/dashboard-graficos-troubleshooting.md](docs/dashboard-graficos-troubleshooting.md)
- [x] Cores dos grÃƒÂ¡ficos via CSS vars (tema centralizado via `useChartTheme()` e componentes sem rgba hardcoded)
- [x] Dashboard: resumo de Metas de poupanÃƒÂ§a (progresso geral, meta mais prÃƒÂ³xima)
- [x] Dashboard: resumo de Wishlist (total pendente, prÃƒÂ³ximo item possÃƒÂ­vel)
- [x] Dashboard: reorganizar Ã¢â‚¬â€ visÃƒÂ£o geral rÃƒÂ¡pida, sem excesso de seÃƒÂ§ÃƒÂµes e com mais grÃƒÂ¡ficos ÃƒÂºteis

### Fase 7 Ã¢â‚¬â€ Features fantasma + correÃƒÂ§ÃƒÂµes de dados
- [x] UI de Spending Limits em /settings (criar, editar, excluir Ã¢â‚¬â€ hoje dados existem sem UI)
- [x] Parcelas automÃƒÂ¡ticas: decrementar remainingInstallments ao criar mÃƒÂªs com emprÃƒÂ©stimo
- [x] Parcelas: mostrar "parcela X/Y" no ExpenseItem quando vem de template loan
- [x] Parcelas: desativar template automaticamente quando installmentNumber > totalInstallments

### Fase 8 Ã¢â‚¬â€ Filtro por pessoa + visÃƒÂ£o casal (Ã¢â€ â€™ movido para Fase 16)

### Fase 9 Ã¢â‚¬â€ Polimento e qualidade de vida Ã¢Å“â€¦
- [x] Ordenar lancamentos por valor / nome / status (select no detalhe do mes)
- [x] Busca dentro do mes (filtrar expenses por texto, com X para limpar)
- [x] Export CSV do mes (despesas, entradas, resumo Ã¢â‚¬â€ com BOM UTF-8 para Excel)
- [x] Export CSV do planejamento anual (12 meses com status e saldo)
- [x] Temas customizados v2: multiplos temas, nome+emoji, slide panel tempo real (ColorInput pendente revisao)
- [x] Duplicar mes v2: modo lote (daquele mes em diante), excluir meses, confirmacao granular (regra 5)

### Fase 10 Ã¢â‚¬â€ Plataforma e infraestrutura
- [ ] PWA Ã¢â‚¬â€ app instalÃƒÂ¡vel no celular (manifest, service worker, offline)
- [ ] Migrar para backend (Supabase/Firebase) quando necessÃƒÂ¡rio
- [ ] SincronizaÃƒÂ§ÃƒÂ£o entre dispositivos (quando tiver backend)
- [ ] AutenticaÃƒÂ§ÃƒÂ£o simples (login do casal)

---

## Fases futuras

### Fase 11 Ã¢â‚¬â€ Analises e relatorios avancados Ã¢Å“â€¦
- [x] Pagina /analytics com relatorios avancados e navegacao no sidebar
- [x] Filtros globais em /analytics: periodo de/ate, mes de referencia, ano do relatorio e opcao de meses finalizados; selects mostram so meses com dados e o padrao respeita o mes atual logico da dashboard
- [x] Comparativo mes a mes: "Marco gastou 12% mais que Fevereiro em variaveis"
- [x] Top 5 maiores gastos do mes (ranking visual)
- [x] Grafico de tendencia: evolucao de uma categoria especifica ao longo dos meses
- [x] Media movel de 3 meses por categoria (suaviza picos)
- [x] Relatorio anual: resumo do ano com destaques, graficos consolidados
- [x] Previsao de saldo futuro com base em padrao historico (nao so templates)
- [x] Comparativo anual: este ano vs ano passado (total, por categoria, evolucao)
- [x] Rastreio de inflacao pessoal: "Aluguel subiu 10% desde Jan, Energia +15%"

### Fase 12 Ã¢â‚¬â€ Calendario, vencimentos e alertas
- [x] Pagina /calendar com mes atual logico por padrao e suporte a meses projetados
- [x] Visao calendario do mes: quais contas vencem em qual dia
- [x] Agenda de pagamentos da semana: quais contas vencem nos proximos 7 dias
- [x] Alerta de vencimento: "Aluguel vence em 3 dias" (baseado em dueDay dos templates)
- [x] Alerta de fatura: "Nubank fecha amanha Ã¢â‚¬â€ R$ 1.450 acumulados"
- [x] Alerta de meta: "Reserva de emergencia atingiu 50%!"
- [x] Alerta de parcela: "Emprestimo Tio Carlos: faltam 3 parcelas"
- [x] Alerta de orcamento: aviso quando gasto variavel ultrapassar media dos ultimos 3 meses
- [x] Notificacao contextual: "Hoje e dia 3, Nubank fecha hoje. Acumulado: R$ 1.200"

### Fase 13 - Gestao de dividas (feito)
- [x] Pagina /debts com navegacao no sidebar
- [x] Timeline visual de parcelas: quando cada emprestimo termina
- [x] Simulador "e se eu antecipar parcelas?" ? quanto economiza em juros
- [x] Total de divida vs patrimonio acumulado (metas)
- [x] Alerta quando dividas > 30% da renda (regra de saude financeira)
- [x] Simulador snowball/avalanche: qual ordem pagar as dividas
- [x] Total de divida restante com projecao de quitacao
- [x] "E se eu colocar R$ X a mais por mes?" ? quanto antecipa a quitacao

### Fase 14 - Orcamento inteligente e velocidade de gastos (feito)
- [x] Orcamento por categoria: definir teto mensal por categoria (nao so spending limit)
- [x] Sugestao automatica de orcamento baseada no historico
- [x] Envelope digital: separar dinheiro por finalidade (alimentacao, transporte, lazer)
- [x] "Sobrou no mes passado" - sugerir redistribuir sobra pra metas ou wishlist
- [x] Velocidade de gasto: "Gastando R$ X/dia, no ritmo atual vai exceder o orcamento em Y dias"
- [x] Auto-sugestao de variaveis recorrentes: ao criar mes, sugerir Uber/Mercado/etc. com media pre-preenchida
- [x] Calculadora de reserva de emergencia: baseada nos gastos mensais, quantos meses de reserva voce tem
- [x] Pagina /budget com navegacao no sidebar
- [x] CategoryBudget e Envelope adicionados ao data model e ao seed bruto
- [x] Guia de uso da pagina /budget - ver [docs/budget-como-usar.md](docs/budget-como-usar.md)

### Fase 15 - Badges e gamificacao (feito)
- [x] Pagina /achievements com navegacao no sidebar
- [x] Badge "Mes no azul" - saldo positivo no mes
- [x] Badge "Streak" - N meses consecutivos com saldo positivo
- [x] Badge "Economista" - gastou menos que a media dos ultimos 3 meses
- [x] Badge "Meta batida" - concluiu uma meta de poupanca
- [x] Badge "Tudo quitado" - todas as contas pagas antes do vencimento
- [x] Indicador de saude financeira (score 0-100 baseado em saldo, limites, metas, dividas)
- [x] Seed bruto ampliado com `paidAt` e uma meta concluida para validar badges sem agregados prontos
- [x] Guia de uso da pagina /achievements - ver [docs/achievements-como-usar.md](docs/achievements-como-usar.md)

### Fase 16 Ã¢â‚¬â€ Casal e compartilhamento
- [ ] Divisao justa: calcular quem deve quanto baseado em renda proporcional
- [ ] Gastos compartilhados vs individuais com resumo visual
- [ ] "Quem gastou mais este mes" Ã¢â‚¬â€ comparativo leve (sem ser competitivo)
- [ ] Filtro global por pessoa (mk / ange / todos) Ã¢â‚¬â€ toggle no header ou sidebar
- [ ] Dashboard, mes e planning respeitam o filtro ativo
- [ ] Resumo individual vs consolidado (quem gasta mais, quem contribui mais)

### Fase 17 Ã¢â‚¬â€ Importacao e automacao (feito)
- [x] Import extrato bancario (OFX/CSV) Ã¢â‚¬â€ parse e associar com categorias
- [x] Quick actions no dashboard: marcar despesas como pagas sem abrir o mes
- [x] Tags em despesas (essencial, lazer, pode cortar) para analise de corte
- [x] Alocacao automatica de sobra: "Sobrou R$ X, distribuir entre metas proporcionalmente?"
- [x] Resumo semanal automatico: "Esta semana voce gastou R$ X, falta R$ Y no mes"
- [x] Seed bruto ampliado com `tags` explicitas no ciclo mais recente e suporte no loader para manter importacao/relatorios testaveis sem agregados
- [x] Guia da fase e dos pontos de uso - ver [docs/importacao-e-automacao-como-usar.md](docs/importacao-e-automacao-como-usar.md)

---

## Fluxo Principal

```
Income (/income)        Settings (/settings)
 entradas fixas       + templates + cartoes + limites + importacao
         ->                          ->
         -------- base mensal / apoio operacional -------
                                   ->
                            Planning (cria mes)
                                   -> pull automatico
                            Month Detail (lanÃƒÂ§amentos reais)
                                   Ã¢â€ â€œ marca como pago Ã¢â€ â€™ finaliza
                            Dashboard (mÃƒÂ©tricas, grÃƒÂ¡ficos, metas, wishlist, dicas)
```

---

## Sistema de Temas

### Arquitetura
- CSS Custom Properties por tema via `[data-theme="X"]` no `<html>`
- Arquivo principal: `assets/scss/_tokens.scss`
- Entry point: `assets/scss/main.scss` (tokens + Tailwind + scrollbars)
- Store: `stores/theme.ts` Ã¢â‚¬â€ persiste no localStorage, aplica `data-theme`

### Tokens principais
```
--color-bg, --color-surface, --color-surface-2/3
--color-border, --color-border-2
--color-accent, --color-accent-dim, --color-accent-glow
--color-text, --color-text-2, --color-text-muted, --color-text-faint
--color-success, --color-warning, --color-danger
--color-cards, --color-fixed, --color-loans, --color-variable
--shadow-sm/md/lg, --radius-sm/md/lg/xl
```

### Nuxt config (CRÃƒÂTICO)
```ts
tailwindcss: { cssPath: '~/assets/scss/main.scss' }  // NÃƒÆ’O usar css: []
```
Remover `content` do `tailwind.config.js` Ã¢â‚¬â€ mÃƒÂ³dulo auto-detecta para Nuxt 4.


