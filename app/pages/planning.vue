<script setup lang="ts">
import type {
  PlanningCategoryKey,
  PlanningCategorySegment,
  PlanningLegendItem,
  PlanningMonthCardViewModel,
  PlanningMonthState,
  PlanningYearProgressItem,
} from '~/types/planning'
import { useFinanceStore } from '~/stores/finance'
import PlanningHeader from '~/components/planning/PlanningHeader.vue'
import PlanningLegend from '~/components/planning/PlanningLegend.vue'
import PlanningMonthCard from '~/components/planning/PlanningMonthCard.vue'
import PlanningSummaryStat from '~/components/planning/PlanningSummaryStat.vue'
import PlanningYearProgress from '~/components/planning/PlanningYearProgress.vue'

const store = useFinanceStore()
const { exportPlanning } = useExportCsv()

onMounted(() => store.loadFromStorage())

const now = new Date()
const currentYear = now.getFullYear()
const currentMonth = now.getMonth() + 1

const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const MONTH_NAMES_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const CATEGORY_KEYS: PlanningCategoryKey[] = ['cards', 'fixed', 'loans', 'variable']
const STATE_LABELS: Record<PlanningMonthState, string> = {
  finalized: 'Finalizado',
  settled: 'Quitado',
  partial: 'Parcial',
  pending: 'Pendente',
  planned: 'Planejado',
  projected: 'Projetado',
  empty: 'Vazio',
}

const selectedYear = ref(currentYear)

function mkKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

function fmt(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function categoryPercent(amount: number, total: number) {
  if (!total) return 0
  return Math.round((amount / total) * 100)
}

function resolveMonthState(input: {
  hasData: boolean
  hasProjected: boolean
  isFuture: boolean
  isFinalized: boolean
  total: number
  paid: number
  remaining: number
}): PlanningMonthState {
  if (!input.hasData) return input.hasProjected ? 'projected' : 'empty'
  if (input.isFinalized) return 'finalized'
  if (input.remaining === 0 && input.total > 0) return 'settled'
  if (input.paid > 0) return 'partial'
  if (input.isFuture) return 'planned'
  return 'pending'
}

function buildCategorySegments(summary: NonNullable<ReturnType<typeof store.monthSummary>>): PlanningCategorySegment[] {
  return CATEGORY_KEYS
    .map(key => ({
      key,
      width: categoryPercent(summary.byCategory[key], summary.total),
    }))
    .filter(segment => segment.width > 0)
}

function createAndGo(year: number, month: number) {
  store.createMonth(year, month)
  navigateTo(`/month/${year}/${month}`)
}

const yearMonths = computed<PlanningMonthCardViewModel[]>(() => {
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1
    const key = mkKey(selectedYear.value, month)
    const data = store.months[key]
    const summary = data ? store.monthSummary(key) : null
    const projected = store.monthProjected(key)
    const projectedIncome = store.monthFixedIncome(key)
    const actualIncome = store.monthTotalIncome(key)
    const isCurrent = selectedYear.value === currentYear && month === currentMonth
    const isFuture = selectedYear.value > currentYear || (selectedYear.value === currentYear && month > currentMonth)
    const hasProjected = projected > 0 || projectedIncome > 0
    const totalExpense = data && summary ? summary.total : projected
    const paidAmount = data && summary ? summary.paid : 0
    const remaining = data && summary ? summary.remaining : projected
    const balance = data ? actualIncome - totalExpense : projectedIncome - projected
    const state = resolveMonthState({
      hasData: !!data,
      hasProjected,
      isFuture,
      isFinalized: !!data?.finalized,
      total: totalExpense,
      paid: paidAmount,
      remaining,
    })

    let footerLabel = ''
    if (data?.finalized) footerLabel = 'finalizado'
    else if (data && remaining === 0 && totalExpense > 0) footerLabel = 'quitado'
    else if (data && remaining > 0) footerLabel = `falta ${fmt(remaining)}`

    return {
      key,
      year: selectedYear.value,
      month,
      link: `/month/${selectedYear.value}/${month}`,
      monthShortLabel: MONTH_NAMES_SHORT[index],
      state,
      statusLabel: data && isCurrent ? 'Atual' : STATE_LABELS[state],
      hasData: !!data,
      hasProjected,
      isCurrent,
      isFinalized: !!data?.finalized,
      totalExpense,
      paidAmount,
      actualIncome,
      projectedIncome,
      balance,
      remaining,
      footerLabel,
      categorySegments: data && summary && summary.total > 0 ? buildCategorySegments(summary) : [],
      progressPercent: totalExpense > 0 ? Math.round((paidAmount / totalExpense) * 100) : 0,
    }
  })
})

const yearTotals = computed(() => {
  return yearMonths.value.reduce((totals, item) => {
    totals.totalExpenses += item.totalExpense
    totals.paid += item.paidAmount
    totals.totalIncome += item.hasData ? item.actualIncome : item.projectedIncome
    return totals
  }, {
    totalExpenses: 0,
    paid: 0,
    totalIncome: 0,
  })
})

const yearTotalCards = computed(() => {
  const remaining = yearTotals.value.totalExpenses - yearTotals.value.paid
  const balance = yearTotals.value.totalIncome - yearTotals.value.totalExpenses

  return [
    {
      key: 'income',
      label: 'Entradas (ano)',
      value: fmt(yearTotals.value.totalIncome),
      caption: 'fixas + variaveis',
      tone: 'success' as const,
    },
    {
      key: 'expenses',
      label: 'Gastos (ano)',
      value: fmt(yearTotals.value.totalExpenses),
      caption: 'total de despesas',
      tone: 'default' as const,
    },
    {
      key: 'paid',
      label: 'Ja pago',
      value: fmt(yearTotals.value.paid),
      caption: 'despesas liquidadas',
      tone: 'success' as const,
    },
    {
      key: 'remaining',
      label: 'Em aberto',
      value: fmt(remaining),
      caption: 'ainda falta pagar',
      tone: 'danger' as const,
    },
    {
      key: 'balance',
      label: 'Saldo projetado',
      value: fmt(balance),
      caption: 'entradas menos gastos',
      tone: balance >= 0 ? 'success' as const : 'danger' as const,
    },
  ]
})

const monthsWithData = computed(() =>
  yearMonths.value.filter(item => item.hasData).length,
)

const hasProjectionNotice = computed(() =>
  store.templates.some(template => template.active) && monthsWithData.value < 12,
)

const yearProgressItems = computed<PlanningYearProgressItem[]>(() =>
  yearMonths.value.map(item => ({
    key: item.key,
    label: MONTH_NAMES[item.month - 1],
    state: item.state,
    isCurrent: item.isCurrent,
  })),
)

const legendItems: PlanningLegendItem[] = [
  { label: 'Finalizado', state: 'finalized' },
  { label: 'Quitado', state: 'settled' },
  { label: 'Pago parcial', state: 'partial' },
  { label: 'Pendente', state: 'pending' },
  { label: 'Planejado', state: 'planned' },
  { label: 'Projetado', state: 'projected' },
  { label: 'Vazio', state: 'empty' },
]
</script>

<template>
  <div class="planning">
    <PlanningHeader
      :selected-year="selectedYear"
      @export="exportPlanning(selectedYear)"
      @update:selected-year="selectedYear = $event"
    />

    <section class="planning_summary card-sm">
      <div class="planning_summary_grid">
        <PlanningSummaryStat
          v-for="item in yearTotalCards"
          :key="item.key"
          :label="item.label"
          :value="item.value"
          :caption="item.caption"
          :tone="item.tone"
        />
      </div>

      <PlanningYearProgress :items="yearProgressItems" />
    </section>

    <section v-if="hasProjectionNotice" class="planning_notice">
      <svg class="planning_notice_icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>

      <p class="planning_notice_text s-muted">
        Meses sem dados mostram valores projetados com base nos templates fixos ativos.
        Clique em um mes para cria-lo e registrar os gastos reais.
      </p>
    </section>

    <section class="planning_month_grid">
      <PlanningMonthCard
        v-for="item in yearMonths"
        :key="item.key"
        :item="item"
        @create="createAndGo"
      />
    </section>

    <PlanningLegend :items="legendItems" />
  </div>
</template>

<style scoped lang="scss">
.planning {
  display: grid;
  gap: 1.1rem;
}

.planning_summary {
  display: grid;
  gap: 0.75rem;
}

.planning_summary_grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.75rem;
}

.planning_notice {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.55rem;
  align-items: start;
  padding: 0.7rem 0.85rem;
  border: 1px solid var(--color-border);
  border-radius: 0.9rem;
  background: var(--color-surface-2);
}

.planning_notice_icon {
  width: 0.95rem;
  height: 0.95rem;
  margin-top: 0.05rem;
  flex-shrink: 0;
}

.planning_notice_text {
  font-size: 0.74rem;
  line-height: 1.35;
}

.planning_month_grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.6rem;
}

@media (max-width: 1180px) {
  .planning_summary_grid,
  .planning_month_grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .planning_summary_grid,
  .planning_month_grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .planning_summary_grid,
  .planning_month_grid {
    grid-template-columns: 1fr;
  }
}
</style>
