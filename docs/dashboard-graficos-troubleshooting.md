# Troubleshooting: gráficos do dashboard

Este documento registra os problemas já encontrados na dashboard com Chart.js e como resolver rapidamente se acontecer de novo.

## Sintomas já vistos

- Cards da dashboard aparecem, mas a área do gráfico fica vazia.
- O `<canvas>` não é montado.
- O gráfico compila no build, mas não renderiza no navegador.
- Console com `Failed to resolve component`.
- Console com erro de controller/element do Chart.js não registrado.

## Causas reais já encontradas

### 1. Componente Vue não resolvido

Os componentes de gráfico ficam em `app/components/charts/`.
Em algumas páginas, o Nuxt não resolveu automaticamente os nomes curtos usados no template.

Casos que já quebraram:

- `DonutChart`
- `BarEvolutionChart`

Quando isso acontece, o console mostra algo como `Failed to resolve component` e nenhum canvas útil é renderizado.

## Como corrigir

Importar explicitamente os gráficos na página que usa o componente.

Exemplo:

```ts
import DonutChart from '~/components/charts/DonutChart.vue'
import BarEvolutionChart from '~/components/charts/BarEvolutionChart.vue'
```

Páginas onde isso foi aplicado:

- `app/pages/index.vue`
- `app/pages/month/[year]/[month].vue`

### 2. Registro incompleto do Chart.js

Se o componente usa linha, donut ou barras, o Chart.js precisa ter os controllers/elements/plugins registrados no próprio componente.

Itens que já faltaram em bugs anteriores:

- `LineController`
- `PointElement`
- `LineElement`
- `DoughnutController`

## Como corrigir

Garantir `ChartJS.register(...)` com tudo que o gráfico usa.

Exemplo:

```ts
ChartJS.register(
  BarController,
  CategoryScale,
  LinearScale,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  Legend
)
```

### 3. Cores hardcoded fora do sistema de temas

Os gráficos estavam usando `rgba(...)` fixo, o que violava a regra do projeto de usar apenas CSS vars.

## Como corrigir

Centralizar leitura de tokens no composable:

- `app/composables/useChartTheme.ts`

Ele expõe:

- `getCssVar(name)`
- `withAlpha(color, alpha)`
- `getCssVarAlpha(name, alpha)`

Com isso, os componentes usam apenas tokens do tema ativo.

Componentes atualizados para esse padrão:

- `app/components/charts/DonutChart.vue`
- `app/components/charts/BarEvolutionChart.vue`
- `app/components/charts/MiniDonutChart.vue`
- `app/components/charts/CashFlowProjectionChart.vue`
- `app/components/charts/HorizontalValueChart.vue`

## Checklist rápido quando um gráfico sumir

1. Verificar o console do navegador.
2. Se houver `Failed to resolve component`, importar explicitamente o componente na página.
3. Se houver erro de controller/element, revisar `ChartJS.register(...)`.
4. Confirmar que o gráfico está dentro de `ClientOnly`.
5. Confirmar que existem dados válidos no dataset.
6. Confirmar que as cores vêm de CSS vars, não de valores hardcoded.

## Como validamos a correção

### Build

```bash
npm run build
```

### Smoke test com seed

Fluxo usado:

1. Abrir `/settings`
2. Clicar em `Popular dados de teste`
3. Confirmar em `Popular`
4. Abrir `/`
5. Verificar renderização dos canvases e ausência de erros no console

Resultado final da validação desta correção:

- 6 canvases renderizados na dashboard
- canvases com pixels pintados
- nenhum `Failed to resolve component`
- nenhum erro relacionado a `chart` ou `canvas`

## Prevenção

- Sempre importar explicitamente gráficos usados em páginas quando estiverem em subpastas de `components`.
- Sempre registrar no componente todos os controllers/elements/plugins usados.
- Sempre usar `useChartTheme()` para cores.
- Ao adicionar gráfico novo, validar com seed + inspeção de console antes de considerar concluído.
