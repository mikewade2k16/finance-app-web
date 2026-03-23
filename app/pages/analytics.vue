<script setup lang="ts">
import { useFinanceStore, type Category, type Expense } from '~/stores/finance'
import CashFlowProjectionChart from '~/components/charts/CashFlowProjectionChart.vue'
import GroupedBarChart from '~/components/charts/GroupedBarChart.vue'
import HorizontalValueChart from '~/components/charts/HorizontalValueChart.vue'
import LineTrendChart from '~/components/charts/LineTrendChart.vue'

interface AnalyticsMonth {
  key: string
  year: number
  month: number
  shortLabel: string
  fullLabel: string
  total: number
  paid: number
  remaining: number
  byCategory: Record<Category, number>
  totalIncome: number
  balance: number
  finalized: boolean
  expenses: Expense[]
}

interface YearSeriesItem {
  key: string
  year: number
  month: number
  label: string
  fullLabel: string
  income: number
  expenses: number
  paid: number
  balance: number
  hasData: boolean
  isCurrent: boolean
}

const store = useFinanceStore()
onMounted(() => store.loadFromStorage())

const now = new Date()
const currentYear = now.getFullYear()
const currentMonth = now.getMonth() + 1

const MONTH_NAMES_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const CATEGORY_ORDER: Category[] = ['cards', 'fixed', 'loans', 'variable']
const CATEGORY_META: Record<Category, { label: string; icon: string; colorVar: string }> = {
  cards: { label: 'Cartoes', icon: '💳', colorVar: '--color-cards' },
  fixed: { label: 'Fixos', icon: '🏠', colorVar: '--color-fixed' },
  loans: { label: 'Emprestimos', icon: '📋', colorVar: '--color-loans' },
  variable: { label: 'Variaveis', icon: '🛒', colorVar: '--color-variable' },
}

const selectedComparisonKey = ref('')
const selectedRangeStartKey = ref('')
const selectedRangeEndKey = ref('')
const selectedCategory = ref<Category>('variable')
const selectedYear = ref(currentYear)
const selectedInflationKey = ref('')
const onlyFinalized = ref(false)

function mkKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

function monthKeyToNumber(key: string) {
  const [year, month] = key.split('-').map(Number)
  return year * 12 + month
}

function fmt(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function fmtSigned(value: number) {
  return `${value >= 0 ? '+' : ''}${fmt(value)}`
}

function fmtPct(value: number | null, digits = 1) {
  if (value == null || Number.isNaN(value)) return '—'
  return `${value >= 0 ? '+' : ''}${value.toLocaleString('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`
}

function average(values: number[]) {
  if (!values.length) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function weightedAverage(values: number[]) {
  if (!values.length) return 0

  const totalWeight = values.reduce((sum, _, index) => sum + index + 1, 0)
  return values.reduce((sum, value, index) => sum + value * (index + 1), 0) / totalWeight
}

function calcDeltaPct(current: number, previous: number) {
  if (previous === 0) {
    return current > 0 ? 100 : null
  }

  return ((current - previous) / previous) * 100
}

function movingAverage(values: number[], windowSize = 3) {
  return values.map((_, index) => {
    if (index + 1 < windowSize) return null
    return average(values.slice(index - windowSize + 1, index + 1))
  })
}

function nextMonth(year: number, month: number, offset: number) {
  let nextYear = year
  let nextMonthValue = month + offset

  while (nextMonthValue > 12) {
    nextMonthValue -= 12
    nextYear += 1
  }

  while (nextMonthValue < 1) {
    nextMonthValue += 12
    nextYear -= 1
  }

  return { year: nextYear, month: nextMonthValue }
}

function forecastMomentum(values: number[]) {
  if (values.length < 2) return 0

  const recentValues = values.slice(-3)
  const previousValues = values.slice(0, Math.max(values.length - recentValues.length, 1))
  return average(recentValues) - average(previousValues)
}

function expenseMetaLabel(expense: Expense) {
  const parts = [CATEGORY_META[expense.category].label]

  if (expense.installmentCurrent && expense.installmentTotal) {
    parts.push(`Parcela ${expense.installmentCurrent}/${expense.installmentTotal}`)
  }

  parts.push(expense.paid ? 'Pago' : 'Aberto')
  return parts.join(' · ')
}

function rangeStartFor(endKey: string, months: AnalyticsMonth[], count = 6) {
  const endIndex = months.findIndex(month => month.key === endKey)
  if (endIndex === -1) return months[0]?.key || ''
  return months[Math.max(endIndex - count + 1, 0)]?.key || months[0]?.key || ''
}

function setRangeToRecent(count = 6) {
  const months = availableFilterMonths.value
  const preferred = preferredReferenceMonth.value
  if (!months.length || !preferred) return

  selectedRangeEndKey.value = preferred.key
  selectedRangeStartKey.value = rangeStartFor(preferred.key, months, count)
}

function setRangeToAll() {
  const months = availableFilterMonths.value
  if (!months.length) return

  selectedRangeStartKey.value = months[0]!.key
  selectedRangeEndKey.value = months[months.length - 1]!.key
}

const actualMonths = computed<AnalyticsMonth[]>(() =>
  Object.values(store.months)
    .sort((a, b) => (a.year - b.year) || (a.month - b.month))
    .map((month) => {
      const summary = store.monthSummary(month.key)
      const totalIncome = store.monthTotalIncome(month.key)

      return {
        key: month.key,
        year: month.year,
        month: month.month,
        shortLabel: MONTH_NAMES_SHORT[month.month - 1] || month.key,
        fullLabel: `${MONTH_NAMES[month.month - 1]} ${month.year}`,
        total: summary.total,
        paid: summary.paid,
        remaining: summary.remaining,
        byCategory: summary.byCategory,
        totalIncome,
        balance: totalIncome - summary.total,
        finalized: !!month.finalized,
        expenses: month.expenses,
      }
    }),
)

const latestActualMonth = computed(() => actualMonths.value.at(-1) || null)
const calendarKey = computed(() => mkKey(currentYear, currentMonth))
const logicalCurrentMonth = computed(() => {
  const calendarMonth = store.months[calendarKey.value]
  return calendarMonth?.finalized
    ? nextMonth(currentYear, currentMonth, 1)
    : { year: currentYear, month: currentMonth }
})
const logicalCurrentKey = computed(() =>
  mkKey(logicalCurrentMonth.value.year, logicalCurrentMonth.value.month),
)

const availableFilterMonths = computed(() =>
  actualMonths.value.filter(month => !onlyFinalized.value || month.finalized),
)

const preferredReferenceMonth = computed(() =>
  availableFilterMonths.value.find(month => month.key === logicalCurrentKey.value)
  || availableFilterMonths.value.at(-1)
  || actualMonths.value.find(month => month.key === logicalCurrentKey.value)
  || latestActualMonth.value
  || null,
)

const filteredMonths = computed(() => {
  const months = availableFilterMonths.value
  if (!months.length) return []

  const startKey = selectedRangeStartKey.value || months[0]!.key
  const endKey = selectedRangeEndKey.value || months[months.length - 1]!.key
  const start = Math.min(monthKeyToNumber(startKey), monthKeyToNumber(endKey))
  const end = Math.max(monthKeyToNumber(startKey), monthKeyToNumber(endKey))

  return months.filter(month => {
    const current = monthKeyToNumber(month.key)
    return current >= start && current <= end
  })
})

const availableYears = computed(() =>
  [...new Set(filteredMonths.value.map(month => month.year))].sort((a, b) => b - a),
)

const filteredRangeLabel = computed(() => {
  if (!filteredMonths.value.length) return 'Sem meses no recorte'
  if (filteredMonths.value.length === 1) return filteredMonths.value[0]!.fullLabel

  return `${filteredMonths.value[0]!.shortLabel}/${filteredMonths.value[0]!.year} até ${filteredMonths.value[filteredMonths.value.length - 1]!.shortLabel}/${filteredMonths.value[filteredMonths.value.length - 1]!.year}`
})

const comparisonMonth = computed(() =>
  filteredMonths.value.find(month => month.key === selectedComparisonKey.value) || null,
)

const comparisonMonthIndex = computed(() =>
  filteredMonths.value.findIndex(month => month.key === selectedComparisonKey.value),
)

const previousComparisonMonth = computed(() =>
  comparisonMonthIndex.value > 0 ? filteredMonths.value[comparisonMonthIndex.value - 1] || null : null,
)

const comparisonRows = computed(() =>
  CATEGORY_ORDER
    .map((category) => {
      const currentValue = comparisonMonth.value?.byCategory[category] || 0
      const previousValue = previousComparisonMonth.value?.byCategory[category] || 0

      return {
        category,
        meta: CATEGORY_META[category],
        currentValue,
        previousValue,
        deltaPct: calcDeltaPct(currentValue, previousValue),
      }
    })
    .filter(row => row.currentValue > 0 || row.previousValue > 0),
)

const comparisonHeadline = computed(() => {
  if (!comparisonMonth.value || !previousComparisonMonth.value) return null

  const strongestRow = comparisonRows.value
    .filter(row => row.deltaPct != null)
    .sort((a, b) => Math.abs(b.deltaPct || 0) - Math.abs(a.deltaPct || 0))[0] || null

  if (!strongestRow) {
    return `${comparisonMonth.value.fullLabel} ficou praticamente alinhado com ${previousComparisonMonth.value.fullLabel}.`
  }

  const direction = (strongestRow.deltaPct || 0) >= 0 ? 'subiu' : 'caiu'
  return `${comparisonMonth.value.fullLabel} ${direction} ${fmtPct(strongestRow.deltaPct)} em ${strongestRow.meta.label.toLowerCase()} contra ${previousComparisonMonth.value.fullLabel}.`
})

const comparisonChartLabels = computed(() => comparisonRows.value.map(row => row.meta.label))
const comparisonChartDatasets = computed(() => [
  {
    label: previousComparisonMonth.value?.shortLabel || 'Anterior',
    values: comparisonRows.value.map(row => row.previousValue),
    colorVar: '--color-text-faint',
    alpha: 0.42,
  },
  {
    label: comparisonMonth.value?.shortLabel || 'Atual',
    values: comparisonRows.value.map(row => row.currentValue),
    colorVar: '--color-accent',
    alpha: 0.78,
  },
])

const topExpenses = computed(() =>
  comparisonMonth.value
    ? [...comparisonMonth.value.expenses]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5)
    : [],
)

const topExpenseChartItems = computed(() =>
  topExpenses.value.map(expense => ({
    label: expense.name,
    value: expense.amount,
    colorVar: CATEGORY_META[expense.category].colorVar,
  })),
)

const trendMonths = computed(() => filteredMonths.value)
const categoryTrendValues = computed(() =>
  trendMonths.value.map(month => month.byCategory[selectedCategory.value] || 0),
)
const categoryTrendAverage = computed(() => movingAverage(categoryTrendValues.value, 3))
const categoryTrendHigh = computed(() => {
  if (!trendMonths.value.length) return null

  const pairs = trendMonths.value.map((month, index) => ({
    month,
    value: categoryTrendValues.value[index] || 0,
  }))

  return pairs.sort((a, b) => b.value - a.value)[0] || null
})
const categoryTrendChartDatasets = computed(() => [
  {
    label: CATEGORY_META[selectedCategory.value].label,
    values: categoryTrendValues.value,
    colorVar: CATEGORY_META[selectedCategory.value].colorVar,
    area: true,
  },
  {
    label: 'Media movel 3m',
    values: categoryTrendAverage.value,
    colorVar: '--color-accent',
    dashed: true,
    pointRadius: 2,
  },
])

const selectedYearSeries = computed<YearSeriesItem[]>(() =>
  filteredMonths.value
    .filter(month => month.year === selectedYear.value)
    .map(month => ({
      key: month.key,
      year: month.year,
      month: month.month,
      label: month.shortLabel,
      fullLabel: month.fullLabel,
      income: month.totalIncome,
      expenses: month.total,
      paid: month.paid,
      balance: month.balance,
      hasData: true,
      isCurrent: month.key === logicalCurrentKey.value,
    })),
)

const selectedYearHighlights = computed(() => {
  const series = selectedYearSeries.value
  const bestMonth = [...series].sort((a, b) => b.balance - a.balance)[0] || null
  const worstMonth = [...series].sort((a, b) => a.balance - b.balance)[0] || null

  return {
    totalIncome: series.reduce((sum, item) => sum + item.income, 0),
    totalExpenses: series.reduce((sum, item) => sum + item.expenses, 0),
    balance: series.reduce((sum, item) => sum + item.balance, 0),
    monthsInRange: series.length,
    finalizedMonths: selectedYearSeries.value.filter(month => {
      const data = actualMonths.value.find(item => item.key === month.key)
      return !!data?.finalized
    }).length,
    bestMonth,
    worstMonth,
  }
})

const annualComparisonBaseMonths = computed(() => {
  return [...new Set(selectedYearSeries.value.map(month => month.month))].sort((a, b) => a - b)
})

const annualComparisonSummary = computed(() => {
  const months = annualComparisonBaseMonths.value

  const currentTotals = months.map((month) => {
    const key = mkKey(selectedYear.value, month)
    return {
      expense: store.months[key] ? store.monthSummary(key).total : 0,
      income: store.months[key] ? store.monthTotalIncome(key) : 0,
    }
  })

  const previousTotals = months.map((month) => {
    const key = mkKey(selectedYear.value - 1, month)
    return {
      expense: store.months[key] ? store.monthSummary(key).total : 0,
      income: store.months[key] ? store.monthTotalIncome(key) : 0,
    }
  })

  const currentExpense = currentTotals.reduce((sum, item) => sum + item.expense, 0)
  const previousExpense = previousTotals.reduce((sum, item) => sum + item.expense, 0)
  const currentIncome = currentTotals.reduce((sum, item) => sum + item.income, 0)
  const previousIncome = previousTotals.reduce((sum, item) => sum + item.income, 0)

  return {
    monthsCompared: months.length,
    currentExpense,
    previousExpense,
    currentIncome,
    previousIncome,
    expenseDeltaPct: calcDeltaPct(currentExpense, previousExpense),
    incomeDeltaPct: calcDeltaPct(currentIncome, previousIncome),
  }
})

const annualComparisonCategoryRows = computed(() =>
  CATEGORY_ORDER.map((category) => {
    const currentValue = annualComparisonBaseMonths.value.reduce((sum, month) => {
      const key = mkKey(selectedYear.value, month)
      return sum + (store.months[key] ? store.monthSummary(key).byCategory[category] || 0 : 0)
    }, 0)

    const previousValue = annualComparisonBaseMonths.value.reduce((sum, month) => {
      const key = mkKey(selectedYear.value - 1, month)
      return sum + (store.months[key] ? store.monthSummary(key).byCategory[category] || 0 : 0)
    }, 0)

    return {
      category,
      meta: CATEGORY_META[category],
      currentValue,
      previousValue,
      deltaPct: calcDeltaPct(currentValue, previousValue),
    }
  }).filter(row => row.currentValue > 0 || row.previousValue > 0),
)

const annualComparisonCategoryLabels = computed(() =>
  annualComparisonCategoryRows.value.map(row => row.meta.label),
)

const annualComparisonCategoryDatasets = computed(() => [
  {
    label: String(selectedYear.value - 1),
    values: annualComparisonCategoryRows.value.map(row => row.previousValue),
    colorVar: '--color-text-faint',
    alpha: 0.42,
  },
  {
    label: String(selectedYear.value),
    values: annualComparisonCategoryRows.value.map(row => row.currentValue),
    colorVar: '--color-accent',
    alpha: 0.78,
  },
])

const annualComparisonEvolutionDatasets = computed(() => [
  {
    label: String(selectedYear.value - 1),
    values: annualComparisonBaseMonths.value.map((month) => {
      const key = mkKey(selectedYear.value - 1, month)
      return store.months[key] ? store.monthSummary(key).total : null
    }),
    colorVar: '--color-text-faint',
  },
  {
    label: String(selectedYear.value),
    values: annualComparisonBaseMonths.value.map((month) => {
      const key = mkKey(selectedYear.value, month)
      return store.months[key] ? store.monthSummary(key).total : null
    }),
    colorVar: '--color-accent',
    area: true,
  },
])

const forecastSeries = computed(() => {
  const sourceMonths = filteredMonths.value.slice(-6)
  const baseMonth = filteredMonths.value.at(-1) || null

  if (!sourceMonths.length || !baseMonth) return []

  const expenseHistory = sourceMonths.map(month => month.total)
  const incomeHistory = sourceMonths.map(month => month.totalIncome)
  const weightedExpense = weightedAverage(expenseHistory)
  const weightedIncome = weightedAverage(incomeHistory)
  const expenseMomentum = forecastMomentum(expenseHistory)
  const incomeMomentum = forecastMomentum(incomeHistory)

  return Array.from({ length: 6 }, (_, index) => {
    const future = nextMonth(baseMonth.year, baseMonth.month, index + 1)
    const key = mkKey(future.year, future.month)
    const templateIncome = store.monthFixedIncome(key)
    const templateExpense = store.monthProjected(key)
    const income = Math.max((weightedIncome * 0.6) + (templateIncome * 0.4) + (incomeMomentum * index * 0.2), 0)
    const expenses = Math.max((weightedExpense * 0.6) + (templateExpense * 0.4) + (expenseMomentum * index * 0.2), 0)

    return {
      label: MONTH_NAMES_SHORT[future.month - 1] || key,
      fullLabel: `${MONTH_NAMES[future.month - 1]} ${future.year}`,
      income,
      expenses,
      balance: income - expenses,
      hasData: false,
      isCurrent: index === 0,
    }
  })
})

const forecastSummary = computed(() => ({
  totalBalance: forecastSeries.value.reduce((sum, month) => sum + month.balance, 0),
  averageIncome: average(forecastSeries.value.map(month => month.income)),
  averageExpenses: average(forecastSeries.value.map(month => month.expenses)),
  negativeMonths: forecastSeries.value.filter(month => month.balance < 0).length,
}))

const recurringExpenseHistory = computed(() => {
  const map: Record<string, {
    key: string
    name: string
    records: Array<{ key: string; label: string; fullLabel: string; amount: number }>
  }> = {}

  for (const month of filteredMonths.value) {
    const monthTotals = new Map<string, { name: string; amount: number }>()

    for (const expense of month.expenses) {
      const normalized = expense.name.trim().toLowerCase()
      const current = monthTotals.get(normalized)

      monthTotals.set(normalized, {
        name: expense.name,
        amount: (current?.amount || 0) + expense.amount,
      })
    }

    for (const [key, value] of monthTotals.entries()) {
      if (!map[key]) {
        map[key] = { key, name: value.name, records: [] }
      }

      map[key]!.records.push({
        key: month.key,
        label: month.shortLabel,
        fullLabel: month.fullLabel,
        amount: value.amount,
      })
    }
  }

  return Object.values(map)
    .map((item) => {
      const first = item.records[0]
      const latest = item.records.at(-1)
      if (!first || !latest) return null

      const changeAmount = latest.amount - first.amount
      const changePct = first.amount > 0 ? (changeAmount / first.amount) * 100 : 0

      return {
        ...item,
        first,
        latest,
        changeAmount,
        changePct,
        averageAmount: average(item.records.map(record => record.amount)),
      }
    })
    .filter((item): item is NonNullable<typeof item> => !!item && item.records.length >= 3)
    .sort((a, b) => b.changePct - a.changePct)
})

const inflationRanking = computed(() =>
  recurringExpenseHistory.value
    .filter(item => item.changePct > 0)
    .slice(0, 6),
)

const inflationRankingChartItems = computed(() =>
  inflationRanking.value.map(item => ({
    label: item.name,
    value: item.changePct,
    colorVar: item.changePct >= 15 ? '--color-danger' : '--color-warning',
  })),
)

const selectedInflationItem = computed(() =>
  recurringExpenseHistory.value.find(item => item.key === selectedInflationKey.value)
  || recurringExpenseHistory.value[0]
  || null,
)

const selectedInflationTrendDatasets = computed(() => {
  if (!selectedInflationItem.value) return []

  const colorVar = selectedInflationItem.value.changePct >= 0 ? '--color-danger' : '--color-success'
  return [
    {
      label: selectedInflationItem.value.name,
      values: selectedInflationItem.value.records.map(record => record.amount),
      colorVar,
      area: true,
    },
    {
      label: 'Base inicial',
      values: selectedInflationItem.value.records.map(() => selectedInflationItem.value?.first.amount || 0),
      colorVar: '--color-text-faint',
      dashed: true,
      pointRadius: 2,
    },
  ]
})

const summaryTiles = computed(() => {
  const comparisonDelta = comparisonMonth.value && previousComparisonMonth.value
    ? calcDeltaPct(comparisonMonth.value.total, previousComparisonMonth.value.total)
    : null

  return [
    {
      label: 'Meses no recorte',
      value: filteredMonths.value.length.toLocaleString('pt-BR'),
      helper: filteredRangeLabel.value,
      tone: 'var(--color-accent)',
    },
    {
      label: 'Comparativo do mes',
      value: fmtPct(comparisonDelta),
      helper: previousComparisonMonth.value ? `${comparisonMonth.value?.shortLabel} vs ${previousComparisonMonth.value.shortLabel}` : 'falta mes anterior',
      tone: comparisonDelta != null && comparisonDelta > 0 ? 'var(--color-danger)' : 'var(--color-success)',
    },
    {
      label: `Saldo ${selectedYear.value}`,
      value: fmtSigned(selectedYearHighlights.value.balance),
      helper: `${selectedYearHighlights.value.monthsInRange} mes(es) no recorte · ${selectedYearHighlights.value.finalizedMonths} finalizado(s)`,
      tone: selectedYearHighlights.value.balance >= 0 ? 'var(--color-success)' : 'var(--color-danger)',
    },
    {
      label: 'Previsao 6 meses',
      value: fmtSigned(forecastSummary.value.totalBalance),
      helper: `${forecastSummary.value.negativeMonths} mes(es) em risco`,
      tone: forecastSummary.value.totalBalance >= 0 ? 'var(--color-success)' : 'var(--color-danger)',
    },
  ]
})

watchEffect(() => {
  const months = availableFilterMonths.value
  if (!months.length) {
    selectedRangeStartKey.value = ''
    selectedRangeEndKey.value = ''
    selectedComparisonKey.value = ''
    selectedInflationKey.value = ''
    return
  }

  const preferred = preferredReferenceMonth.value || months[months.length - 1]!
  const hasStart = months.some(month => month.key === selectedRangeStartKey.value)
  const hasEnd = months.some(month => month.key === selectedRangeEndKey.value)

  if (!hasEnd) {
    selectedRangeEndKey.value = preferred.key
  }

  if (!hasStart) {
    selectedRangeStartKey.value = rangeStartFor(selectedRangeEndKey.value || preferred.key, months, 6)
  }

  if (monthKeyToNumber(selectedRangeStartKey.value) > monthKeyToNumber(selectedRangeEndKey.value)) {
    const nextStart = selectedRangeEndKey.value
    const nextEnd = selectedRangeStartKey.value
    selectedRangeStartKey.value = nextStart
    selectedRangeEndKey.value = nextEnd
  }

  const filtered = filteredMonths.value
  if (filtered.length > 0 && !filtered.some(month => month.key === selectedComparisonKey.value)) {
    selectedComparisonKey.value = filtered.find(month => month.key === preferred.key)?.key || filtered[filtered.length - 1]!.key
  }

  const preferredYear = comparisonMonth.value?.year || preferred.year
  if (availableYears.value.length > 0 && !availableYears.value.includes(selectedYear.value)) {
    selectedYear.value = availableYears.value.includes(preferredYear)
      ? preferredYear
      : availableYears.value[0]!
  }

  if (!recurringExpenseHistory.value.length) {
    selectedInflationKey.value = ''
    return
  }

  if (!recurringExpenseHistory.value.some(item => item.key === selectedInflationKey.value)) {
    selectedInflationKey.value = recurringExpenseHistory.value[0]!.key
  }
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div>
        <h1 class="text-2xl font-bold s-text">Analises</h1>
        <p class="text-sm s-muted mt-1">
          Relatorios avancados para comparar meses, enxergar tendencia, prever saldo e rastrear inflacao pessoal.
        </p>
      </div>

      <div class="flex items-center gap-2">
        <NuxtLink to="/" class="btn-ghost">Dashboard</NuxtLink>
        <NuxtLink to="/planning" class="btn-ghost">Planejamento</NuxtLink>
      </div>
    </div>

    <div v-if="!actualMonths.length" class="card">
      <h2 class="text-lg font-semibold s-text">Sem historico suficiente</h2>
      <p class="text-sm s-muted mt-2">
        Crie meses com dados reais para liberar os relatorios avancados desta fase.
      </p>
      <NuxtLink to="/settings" class="btn-primary mt-4">Abrir configuracoes</NuxtLink>
    </div>

    <template v-else-if="!availableFilterMonths.length">
      <div class="card">
        <h2 class="text-lg font-semibold s-text">Nenhum mes disponivel no filtro atual</h2>
        <p class="text-sm s-muted mt-2">
          Desative o filtro de meses finalizados para voltar a exibir os meses com dados.
        </p>
        <button class="btn-primary mt-4" @click="onlyFinalized = false">
          Mostrar todos os meses com dados
        </button>
      </div>
    </template>

    <template v-else>
      <div class="card">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 class="text-sm font-semibold s-text-2">Filtros gerais</h2>
            <p class="text-xs s-faint mt-0.5">
              Os selects so mostram meses com dados reais. O padrao usa o mes mais atual disponivel; se o mes do calendario estiver finalizado e o proximo existir, ele vira a referencia.
            </p>
          </div>

          <div class="flex flex-wrap gap-2">
            <button class="btn-ghost" @click="setRangeToRecent(6)">
              Ultimos 6 meses
            </button>
            <button class="btn-ghost" @click="setRangeToAll">
              Historico completo
            </button>
            <button
              class="btn-ghost"
              :style="onlyFinalized ? 'background-color: var(--color-accent-dim); color: var(--color-accent);' : ''"
              @click="onlyFinalized = !onlyFinalized"
            >
              {{ onlyFinalized ? 'So finalizados' : 'Todos com dados' }}
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 mt-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label class="label">De</label>
            <select v-model="selectedRangeStartKey" class="input">
              <option
                v-for="month in availableFilterMonths"
                :key="month.key"
                :value="month.key"
              >
                {{ month.fullLabel }}
              </option>
            </select>
          </div>

          <div>
            <label class="label">Ate</label>
            <select v-model="selectedRangeEndKey" class="input">
              <option
                v-for="month in availableFilterMonths"
                :key="month.key"
                :value="month.key"
              >
                {{ month.fullLabel }}
              </option>
            </select>
          </div>

          <div>
            <label class="label">Mes de referencia</label>
            <select v-model="selectedComparisonKey" class="input">
              <option
                v-for="month in [...filteredMonths].reverse()"
                :key="month.key"
                :value="month.key"
              >
                {{ month.fullLabel }}
              </option>
            </select>
          </div>

          <div>
            <label class="label">Ano do relatorio</label>
            <select v-model="selectedYear" class="input">
              <option
                v-for="year in availableYears"
                :key="year"
                :value="year"
              >
                {{ year }}
              </option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 mt-4 md:grid-cols-3">
          <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
            <p class="text-xs s-faint">Recorte atual</p>
            <p class="text-sm font-medium s-text mt-1">{{ filteredRangeLabel }}</p>
          </div>
          <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
            <p class="text-xs s-faint">Mes de referencia</p>
            <p class="text-sm font-medium s-text mt-1">{{ comparisonMonth?.fullLabel || '—' }}</p>
          </div>
          <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
            <p class="text-xs s-faint">Meses no filtro</p>
            <p class="text-sm font-medium s-text mt-1">{{ filteredMonths.length }}</p>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          v-for="tile in summaryTiles"
          :key="tile.label"
          class="card"
        >
          <p class="text-xs uppercase tracking-wide s-faint">{{ tile.label }}</p>
          <p class="font-mono text-xl font-bold mt-2" :style="`color: ${tile.tone}`">{{ tile.value }}</p>
          <p class="text-xs s-muted mt-2">{{ tile.helper }}</p>
        </div>
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <div class="card xl:col-span-3">
          <div class="flex flex-col gap-3 mb-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 class="text-sm font-semibold s-text-2">Comparativo mes a mes</h2>
              <p class="text-xs s-faint mt-0.5">Leitura rapida do mes de referencia contra o mes anterior dentro do recorte filtrado.</p>
            </div>
          </div>

          <template v-if="comparisonMonth && previousComparisonMonth">
            <div
              class="rounded-2xl border px-4 py-3 mb-4"
              style="border-color: color-mix(in srgb, var(--color-accent) 30%, var(--color-border)); background-color: color-mix(in srgb, var(--color-accent) 8%, var(--color-surface));"
            >
              <p class="text-sm font-medium s-text">{{ comparisonHeadline }}</p>
              <div class="grid grid-cols-2 gap-3 mt-3 md:grid-cols-4">
                <div>
                  <p class="text-xs s-faint">Gastos</p>
                  <p class="font-mono text-sm font-semibold s-text">{{ fmt(comparisonMonth.total) }}</p>
                  <p class="text-xs" :style="(calcDeltaPct(comparisonMonth.total, previousComparisonMonth.total) || 0) >= 0 ? 'color: var(--color-danger)' : 'color: var(--color-success)'">
                    {{ fmtPct(calcDeltaPct(comparisonMonth.total, previousComparisonMonth.total)) }}
                  </p>
                </div>
                <div>
                  <p class="text-xs s-faint">Entradas</p>
                  <p class="font-mono text-sm font-semibold" style="color: var(--color-success);">{{ fmt(comparisonMonth.totalIncome) }}</p>
                  <p class="text-xs" :style="(calcDeltaPct(comparisonMonth.totalIncome, previousComparisonMonth.totalIncome) || 0) >= 0 ? 'color: var(--color-success)' : 'color: var(--color-danger)'">
                    {{ fmtPct(calcDeltaPct(comparisonMonth.totalIncome, previousComparisonMonth.totalIncome)) }}
                  </p>
                </div>
                <div>
                  <p class="text-xs s-faint">Saldo</p>
                  <p class="font-mono text-sm font-semibold" :style="comparisonMonth.balance >= 0 ? 'color: var(--color-success)' : 'color: var(--color-danger)'">
                    {{ fmtSigned(comparisonMonth.balance) }}
                  </p>
                  <p class="text-xs s-faint">vs {{ fmtSigned(previousComparisonMonth.balance) }}</p>
                </div>
                <div>
                  <p class="text-xs s-faint">Pago</p>
                  <p class="font-mono text-sm font-semibold s-accent">{{ Math.round((comparisonMonth.paid / Math.max(comparisonMonth.total, 1)) * 100) }}%</p>
                  <p class="text-xs s-faint">{{ comparisonMonth.finalized ? 'finalizado' : 'aberto' }}</p>
                </div>
              </div>
            </div>

            <ClientOnly>
              <div class="h-72">
                <GroupedBarChart :labels="comparisonChartLabels" :datasets="comparisonChartDatasets" value-mode="currency" />
              </div>
            </ClientOnly>

            <div class="mt-4 grid gap-2 sm:grid-cols-2">
              <div
                v-for="row in comparisonRows"
                :key="row.category"
                class="rounded-xl px-3 py-2"
                style="background-color: var(--color-surface-2);"
              >
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span>{{ row.meta.icon }}</span>
                    <span class="text-sm s-text truncate">{{ row.meta.label }}</span>
                  </div>
                  <span
                    class="text-xs font-medium"
                    :style="(row.deltaPct || 0) >= 0 ? 'color: var(--color-danger)' : 'color: var(--color-success)'"
                  >
                    {{ fmtPct(row.deltaPct) }}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-2 mt-2 text-xs s-faint">
                  <span>{{ previousComparisonMonth.shortLabel }} {{ fmt(row.previousValue) }}</span>
                  <span>{{ comparisonMonth.shortLabel }} {{ fmt(row.currentValue) }}</span>
                </div>
              </div>
            </div>
          </template>

          <p v-else class="text-sm s-faint">Ainda nao existe um segundo mes com dados para comparar.</p>
        </div>

        <div class="card xl:col-span-2">
          <div class="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 class="text-sm font-semibold s-text-2">Top 5 maiores gastos</h2>
              <p class="text-xs s-faint mt-0.5">Ranking visual do mes selecionado.</p>
            </div>
            <span class="text-xs s-faint">{{ comparisonMonth?.shortLabel || '—' }}</span>
          </div>

          <template v-if="topExpenses.length > 0">
            <ClientOnly>
              <div class="h-72">
                <HorizontalValueChart :items="topExpenseChartItems" value-mode="currency" />
              </div>
            </ClientOnly>

            <div class="mt-4 space-y-2">
              <div
                v-for="(expense, index) in topExpenses"
                :key="expense.id"
                class="rounded-xl px-3 py-2 flex items-center justify-between gap-3"
                style="background-color: var(--color-surface-2);"
              >
                <div class="min-w-0">
                  <p class="text-sm font-medium s-text truncate">{{ index + 1 }}. {{ expense.name }}</p>
                  <p class="text-xs s-faint">{{ expenseMetaLabel(expense) }}</p>
                </div>
                <p class="font-mono text-sm font-semibold flex-shrink-0" :style="`color: var(${CATEGORY_META[expense.category].colorVar.slice(2)})`">
                  {{ fmt(expense.amount) }}
                </p>
              </div>
            </div>
          </template>

          <p v-else class="text-sm s-faint">Esse mes ainda nao tem gastos suficientes para montar o ranking.</p>
        </div>
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <div class="card xl:col-span-3">
          <div class="flex flex-col gap-3 mb-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 class="text-sm font-semibold s-text-2">Tendencia por categoria</h2>
              <p class="text-xs s-faint mt-0.5">Evolucao historica com media movel de 3 meses para suavizar picos.</p>
            </div>

            <div class="w-full lg:w-48">
              <label class="label">Categoria</label>
              <select v-model="selectedCategory" class="input">
                <option
                  v-for="category in CATEGORY_ORDER"
                  :key="category"
                  :value="category"
                >
                  {{ CATEGORY_META[category].label }}
                </option>
              </select>
            </div>
          </div>

          <ClientOnly>
            <div class="h-80">
              <LineTrendChart
                :labels="trendMonths.map(month => month.shortLabel)"
                :datasets="categoryTrendChartDatasets"
                value-mode="currency"
              />
            </div>
          </ClientOnly>

          <div class="grid grid-cols-2 gap-3 mt-4 md:grid-cols-4">
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Ultimo ponto</p>
              <p class="font-mono text-sm font-semibold" :style="`color: var(${CATEGORY_META[selectedCategory].colorVar.slice(2)})`">
                {{ fmt(categoryTrendValues.at(-1) || 0) }}
              </p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Media historica</p>
              <p class="font-mono text-sm font-semibold s-text">{{ fmt(average(categoryTrendValues)) }}</p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Media movel</p>
              <p class="font-mono text-sm font-semibold s-accent">{{ fmt(categoryTrendAverage.at(-1) || 0) }}</p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Pico</p>
              <p class="font-mono text-sm font-semibold s-text">{{ categoryTrendHigh ? fmt(categoryTrendHigh.value) : '—' }}</p>
              <p class="text-xs s-faint mt-1">{{ categoryTrendHigh?.month.shortLabel || '—' }}</p>
            </div>
          </div>
        </div>

        <div class="card xl:col-span-2">
          <div class="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 class="text-sm font-semibold s-text-2">Previsao de saldo futuro</h2>
              <p class="text-xs s-faint mt-0.5">Mistura historico recente com baseline dos templates ativos.</p>
            </div>
            <span class="text-xs s-faint">proximos 6 meses</span>
          </div>

          <template v-if="forecastSeries.length > 0">
            <ClientOnly>
              <div class="h-72">
                <CashFlowProjectionChart :months="forecastSeries" />
              </div>
            </ClientOnly>

            <div class="grid grid-cols-2 gap-3 mt-4">
              <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
                <p class="text-xs s-faint">Saldo acumulado</p>
                <p class="font-mono text-sm font-semibold" :style="forecastSummary.totalBalance >= 0 ? 'color: var(--color-success)' : 'color: var(--color-danger)'">
                  {{ fmtSigned(forecastSummary.totalBalance) }}
                </p>
              </div>
              <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
                <p class="text-xs s-faint">Meses em risco</p>
                <p class="font-mono text-sm font-semibold" :style="forecastSummary.negativeMonths > 0 ? 'color: var(--color-danger)' : 'color: var(--color-success)'">
                  {{ forecastSummary.negativeMonths }}
                </p>
              </div>
              <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
                <p class="text-xs s-faint">Entradas medias</p>
                <p class="font-mono text-sm font-semibold" style="color: var(--color-success);">{{ fmt(forecastSummary.averageIncome) }}</p>
              </div>
              <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
                <p class="text-xs s-faint">Gastos medios</p>
                <p class="font-mono text-sm font-semibold s-text">{{ fmt(forecastSummary.averageExpenses) }}</p>
              </div>
            </div>
          </template>

          <p v-else class="text-sm s-faint">Faltam meses reais suficientes para projetar o saldo futuro.</p>
        </div>
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <div class="card xl:col-span-3">
          <div class="flex flex-col gap-3 mb-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 class="text-sm font-semibold s-text-2">Relatorio anual</h2>
              <p class="text-xs s-faint mt-0.5">Resumo do ano escolhido dentro do recorte global de meses com dados.</p>
            </div>
          </div>

          <ClientOnly>
            <div class="h-80">
              <CashFlowProjectionChart :months="selectedYearSeries" />
            </div>
          </ClientOnly>

          <div class="grid grid-cols-2 gap-3 mt-4 md:grid-cols-4">
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Entradas</p>
              <p class="font-mono text-sm font-semibold" style="color: var(--color-success);">{{ fmt(selectedYearHighlights.totalIncome) }}</p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Gastos</p>
              <p class="font-mono text-sm font-semibold s-text">{{ fmt(selectedYearHighlights.totalExpenses) }}</p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Melhor mes</p>
              <p class="font-mono text-sm font-semibold" :style="(selectedYearHighlights.bestMonth?.balance || 0) >= 0 ? 'color: var(--color-success)' : 'color: var(--color-danger)'">
                {{ selectedYearHighlights.bestMonth?.label || '—' }}
              </p>
              <p class="text-xs s-faint mt-1">{{ selectedYearHighlights.bestMonth ? fmtSigned(selectedYearHighlights.bestMonth.balance) : '—' }}</p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Pior mes</p>
              <p class="font-mono text-sm font-semibold" :style="(selectedYearHighlights.worstMonth?.balance || 0) >= 0 ? 'color: var(--color-success)' : 'color: var(--color-danger)'">
                {{ selectedYearHighlights.worstMonth?.label || '—' }}
              </p>
              <p class="text-xs s-faint mt-1">{{ selectedYearHighlights.worstMonth ? fmtSigned(selectedYearHighlights.worstMonth.balance) : '—' }}</p>
            </div>
          </div>
        </div>

        <div class="card xl:col-span-2">
          <div class="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 class="text-sm font-semibold s-text-2">Comparativo anual por categoria</h2>
              <p class="text-xs s-faint mt-0.5">Este ano contra {{ selectedYear - 1 }} nas mesmas categorias.</p>
            </div>
            <span class="text-xs s-faint">{{ annualComparisonSummary.monthsCompared }} mes(es)</span>
          </div>

          <template v-if="annualComparisonCategoryRows.length > 0">
            <ClientOnly>
              <div class="h-72">
                <GroupedBarChart
                  :labels="annualComparisonCategoryLabels"
                  :datasets="annualComparisonCategoryDatasets"
                  value-mode="currency"
                />
              </div>
            </ClientOnly>

            <div class="mt-4 space-y-2">
              <div
                v-for="row in annualComparisonCategoryRows"
                :key="row.category"
                class="rounded-xl px-3 py-2"
                style="background-color: var(--color-surface-2);"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-sm s-text">{{ row.meta.label }}</span>
                  <span
                    class="text-xs font-medium"
                    :style="(row.deltaPct || 0) >= 0 ? 'color: var(--color-danger)' : 'color: var(--color-success)'"
                  >
                    {{ fmtPct(row.deltaPct) }}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-2 mt-1 text-xs s-faint">
                  <span>{{ selectedYear - 1 }} {{ fmt(row.previousValue) }}</span>
                  <span>{{ selectedYear }} {{ fmt(row.currentValue) }}</span>
                </div>
              </div>
            </div>
          </template>

          <p v-else class="text-sm s-faint">Ainda nao existe base anual suficiente para comparar categorias.</p>
        </div>
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <div class="card xl:col-span-3">
          <div class="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 class="text-sm font-semibold s-text-2">Comparativo anual - evolucao mensal</h2>
              <p class="text-xs s-faint mt-0.5">Linha de gastos reais por mes para enxergar ritmo de um ano contra o outro.</p>
            </div>
            <span class="text-xs s-faint">{{ selectedYear }} vs {{ selectedYear - 1 }}</span>
          </div>

          <ClientOnly>
            <div class="h-80">
              <LineTrendChart
                :labels="annualComparisonBaseMonths.map(month => MONTH_NAMES_SHORT[month - 1] || String(month))"
                :datasets="annualComparisonEvolutionDatasets"
                value-mode="currency"
              />
            </div>
          </ClientOnly>

          <div class="grid grid-cols-2 gap-3 mt-4 md:grid-cols-4">
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Gastos {{ selectedYear }}</p>
              <p class="font-mono text-sm font-semibold s-text">{{ fmt(annualComparisonSummary.currentExpense) }}</p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Gastos {{ selectedYear - 1 }}</p>
              <p class="font-mono text-sm font-semibold s-text">{{ fmt(annualComparisonSummary.previousExpense) }}</p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Delta gastos</p>
              <p class="font-mono text-sm font-semibold" :style="(annualComparisonSummary.expenseDeltaPct || 0) >= 0 ? 'color: var(--color-danger)' : 'color: var(--color-success)'">
                {{ fmtPct(annualComparisonSummary.expenseDeltaPct) }}
              </p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-faint">Delta entradas</p>
              <p class="font-mono text-sm font-semibold" :style="(annualComparisonSummary.incomeDeltaPct || 0) >= 0 ? 'color: var(--color-success)' : 'color: var(--color-danger)'">
                {{ fmtPct(annualComparisonSummary.incomeDeltaPct) }}
              </p>
            </div>
          </div>
        </div>

        <div class="card xl:col-span-2">
          <div class="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 class="text-sm font-semibold s-text-2">Inflacao pessoal</h2>
              <p class="text-xs s-faint mt-0.5">Itens recorrentes que mais encareceram no seu proprio historico.</p>
            </div>
            <span class="text-xs s-faint">{{ inflationRanking.length }} destaque{{ inflationRanking.length !== 1 ? 's' : '' }}</span>
          </div>

          <template v-if="inflationRanking.length > 0">
            <ClientOnly>
              <div class="h-72">
                <HorizontalValueChart :items="inflationRankingChartItems" value-mode="percent" />
              </div>
            </ClientOnly>

            <div class="mt-4 space-y-2">
              <div
                v-for="item in inflationRanking.slice(0, 4)"
                :key="item.key"
                class="rounded-xl px-3 py-2 flex items-center justify-between gap-3"
                style="background-color: var(--color-surface-2);"
              >
                <div class="min-w-0">
                  <p class="text-sm font-medium s-text truncate">{{ item.name }}</p>
                  <p class="text-xs s-faint">{{ item.first.fullLabel }} {{ fmt(item.first.amount) }} → {{ item.latest.fullLabel }} {{ fmt(item.latest.amount) }}</p>
                </div>
                <span class="font-mono text-sm font-semibold flex-shrink-0" style="color: var(--color-danger);">
                  {{ fmtPct(item.changePct) }}
                </span>
              </div>
            </div>
          </template>

          <p v-else class="text-sm s-faint">Ainda nao existe recorrencia suficiente para medir inflacao pessoal.</p>
        </div>
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <div class="card xl:col-span-3">
          <div class="flex flex-col gap-3 mb-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 class="text-sm font-semibold s-text-2">Historico do item recorrente</h2>
              <p class="text-xs s-faint mt-0.5">Detalhe do comportamento do item para repetir a analise quando precisar.</p>
            </div>

            <div class="w-full lg:w-56">
              <label class="label">Item</label>
              <select v-model="selectedInflationKey" class="input">
                <option
                  v-for="item in recurringExpenseHistory"
                  :key="item.key"
                  :value="item.key"
                >
                  {{ item.name }}
                </option>
              </select>
            </div>
          </div>

          <template v-if="selectedInflationItem">
            <ClientOnly>
              <div class="h-80">
                <LineTrendChart
                  :labels="selectedInflationItem.records.map(record => record.label)"
                  :datasets="selectedInflationTrendDatasets"
                  value-mode="currency"
                />
              </div>
            </ClientOnly>
          </template>

          <p v-else class="text-sm s-faint">Nenhum item recorrente selecionado.</p>
        </div>

        <div class="card xl:col-span-2">
          <h2 class="text-sm font-semibold s-text-2 mb-4">Insights do item</h2>

          <template v-if="selectedInflationItem">
            <div class="space-y-3">
              <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
                <p class="text-xs s-faint">Variacao total</p>
                <p class="font-mono text-lg font-semibold" :style="selectedInflationItem.changePct >= 0 ? 'color: var(--color-danger)' : 'color: var(--color-success)'">
                  {{ fmtPct(selectedInflationItem.changePct) }}
                </p>
                <p class="text-xs s-faint mt-1">{{ fmt(selectedInflationItem.changeAmount) }} de diferenca no periodo</p>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
                  <p class="text-xs s-faint">Base</p>
                  <p class="font-mono text-sm font-semibold s-text">{{ fmt(selectedInflationItem.first.amount) }}</p>
                  <p class="text-xs s-faint mt-1">{{ selectedInflationItem.first.fullLabel }}</p>
                </div>
                <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
                  <p class="text-xs s-faint">Ultimo</p>
                  <p class="font-mono text-sm font-semibold s-text">{{ fmt(selectedInflationItem.latest.amount) }}</p>
                  <p class="text-xs s-faint mt-1">{{ selectedInflationItem.latest.fullLabel }}</p>
                </div>
              </div>

              <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
                <p class="text-xs s-faint">Media do item</p>
                <p class="font-mono text-sm font-semibold s-accent">{{ fmt(selectedInflationItem.averageAmount) }}</p>
                <p class="text-xs s-faint mt-1">{{ selectedInflationItem.records.length }} meses observados</p>
              </div>

              <div
                class="rounded-xl border px-3 py-3 text-sm"
                :style="selectedInflationItem.changePct >= 0
                  ? 'border-color: color-mix(in srgb, var(--color-danger) 25%, var(--color-border)); background-color: color-mix(in srgb, var(--color-danger) 8%, var(--color-surface)); color: var(--color-text);'
                  : 'border-color: color-mix(in srgb, var(--color-success) 25%, var(--color-border)); background-color: color-mix(in srgb, var(--color-success) 8%, var(--color-surface)); color: var(--color-text);'"
              >
                {{ selectedInflationItem.name }}
                {{
                  selectedInflationItem.changePct >= 0
                    ? `encareceu ${fmtPct(selectedInflationItem.changePct)} desde ${selectedInflationItem.first.label}.`
                    : `ficou ${fmtPct(Math.abs(selectedInflationItem.changePct))} mais barato desde ${selectedInflationItem.first.label}.`
                }}
              </div>
            </div>
          </template>

          <p v-else class="text-sm s-faint">Quando houver recorrencia suficiente, os insights aparecem aqui.</p>
        </div>
      </div>
    </template>
  </div>
</template>
