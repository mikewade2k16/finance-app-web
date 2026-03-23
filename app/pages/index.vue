<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import DonutChart from '~/components/charts/DonutChart.vue'
import BarEvolutionChart from '~/components/charts/BarEvolutionChart.vue'
import CashFlowProjectionChart from '~/components/charts/CashFlowProjectionChart.vue'
import HorizontalValueChart from '~/components/charts/HorizontalValueChart.vue'
import MiniDonutChart from '~/components/charts/MiniDonutChart.vue'
import { buildCutAnalysis, buildQuickActionItems, calculateWeeklySummary } from '~/composables/useFinanceAutomation'
import { EXPENSE_TAG_META } from '~/utils/expenseTags'

const store = useFinanceStore()
onMounted(() => store.loadFromStorage())

const now = new Date()
const currentYear = now.getFullYear()
const currentMonth = now.getMonth() + 1
const today = now.getDate()

const MONTH_NAMES_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

function mkKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

function fmt(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const calendarKey = computed(() => mkKey(currentYear, currentMonth))

const activeMonth = computed(() => {
  const calendarData = store.months[calendarKey.value]

  if (calendarData?.finalized) {
    let month = currentMonth + 1
    let year = currentYear

    if (month > 12) {
      month = 1
      year++
    }

    return { year, month }
  }

  return { year: currentYear, month: currentMonth }
})

const activeKey = computed(() => mkKey(activeMonth.value.year, activeMonth.value.month))
const isShowingNext = computed(() => activeKey.value !== calendarKey.value)
const currentData = computed(() => store.months[activeKey.value])
const currentSummary = computed(() => store.monthSummary(activeKey.value))
const currentTotalIncome = computed(() => store.monthTotalIncome(activeKey.value))
const balance = computed(() => currentTotalIncome.value - currentSummary.value.total)
const paidPercent = computed(() => currentSummary.value.total > 0
  ? Math.round((currentSummary.value.paid / currentSummary.value.total) * 100)
  : 0)

const catMeta: Record<string, { icon: string; label: string; colorVar: string }> = {
  cards: { icon: '💳', label: 'Cartoes', colorVar: 'var(--color-cards)' },
  fixed: { icon: '🏠', label: 'Fixos', colorVar: 'var(--color-fixed)' },
  loans: { icon: '📋', label: 'Emprestimos', colorVar: 'var(--color-loans)' },
  variable: { icon: '🛒', label: 'Gastos', colorVar: 'var(--color-variable)' },
}

const categoryItems = computed(() =>
  Object.entries(currentSummary.value.byCategory)
    .filter(([, amount]) => Number(amount) > 0)
    .map(([key, amount]) => ({
      key,
      amount: Number(amount),
      pct: currentSummary.value.total > 0 ? Math.round((Number(amount) / currentSummary.value.total) * 100) : 0,
      meta: catMeta[key],
    }))
)

const last6Months = computed(() => {
  const result: Array<{ label: string; total: number; paid: number; income: number }> = []

  for (let i = 5; i >= 0; i--) {
    let month = currentMonth - i
    let year = currentYear

    while (month < 1) {
      month += 12
      year--
    }

    const key = mkKey(year, month)
    const summary = store.monthSummary(key)

    result.push({
      label: MONTH_NAMES_SHORT[month - 1],
      total: summary.total,
      paid: summary.paid,
      income: store.monthTotalIncome(key),
    })
  }

  return result
})

const cashFlowProjection = computed(() => {
  const result: Array<{
    label: string
    fullLabel: string
    income: number
    expenses: number
    paid: number
    balance: number
    hasData: boolean
    isCurrent: boolean
  }> = []

  for (let i = 0; i <= 4; i++) {
    let month = activeMonth.value.month + i
    let year = activeMonth.value.year

    while (month > 12) {
      month -= 12
      year++
    }

    const key = mkKey(year, month)
    const hasData = !!store.months[key]
    const summary = store.monthSummary(key)
    const income = store.monthTotalIncome(key)
    const expenses = hasData ? summary.total : store.monthProjected(key)

    result.push({
      label: MONTH_NAMES_SHORT[month - 1],
      fullLabel: `${MONTH_NAMES[month - 1]} ${year}`,
      income,
      expenses,
      paid: hasData ? summary.paid : 0,
      balance: income - expenses,
      hasData,
      isCurrent: i === 0,
    })
  }

  return result
})

const projectedBalance4m = computed(() =>
  cashFlowProjection.value.reduce((sum, month) => sum + month.balance, 0)
)

const activeFixedIncomeTotal = computed(() =>
  store.incomeTemplates.filter(template => template.active).reduce((sum, template) => sum + template.amount, 0)
)

const activeFixedExpenseTotal = computed(() =>
  store.templates.filter(template => template.active).reduce((sum, template) => sum + template.amount, 0)
)

const limitsStatus = computed(() => {
  return store.spendingLimits
    .map(limit => {
      let spent = 0

      if (limit.category) {
        spent = store.categorySpent(activeKey.value, limit.category)
      } else if (limit.templateId) {
        const expense = store.months[activeKey.value]?.expenses.find(item => item.templateId === limit.templateId)
        spent = expense?.amount || 0
      }

      const pct = limit.amount > 0 ? Math.round((spent / limit.amount) * 100) : 0

      return {
        name: limit.name,
        spent,
        limit: limit.amount,
        pct,
        exceeded: pct >= 100,
        alertAt: limit.alertAt,
      }
    })
    .filter(limit => limit.limit > 0)
})

const cardBuyingTips = computed(() => {
  return store.cards
    .filter(card => card.closingDay)
    .map(card => {
      const closingDay = card.closingDay!
      const name = card.person ? `${card.name} (${card.person})` : card.name
      const isAfterClosing = today > closingDay
      const daysToClose = isAfterClosing ? (30 - today + closingDay) : (closingDay - today)

      return {
        name,
        closingDay,
        dueDay: card.dueDay,
        isAfterClosing,
        daysToClose,
      }
    })
})

const variableHistory = computed(() => {
  const nameMap: Record<string, { amounts: number[]; count: number }> = {}

  for (const month of Object.values(store.months)) {
    for (const expense of month.expenses) {
      if (expense.category !== 'variable') continue

      const key = expense.name.toLowerCase()
      if (!nameMap[key]) nameMap[key] = { amounts: [], count: 0 }

      nameMap[key].amounts.push(expense.amount)
      nameMap[key].count++
    }
  }

  return Object.entries(nameMap)
    .filter(([, value]) => value.count >= 2)
    .map(([name, value]) => {
      const avg = Math.round(value.amounts.reduce((sum, amount) => sum + amount, 0) / value.count)
      const last = value.amounts[value.amounts.length - 1] ?? avg
      const trend = value.amounts.length >= 2
        ? last > avg ? 'up' : last < avg ? 'down' : 'stable'
        : 'stable'

      return {
        name: name.charAt(0).toUpperCase() + name.slice(1),
        avg,
        total: value.amounts.reduce((sum, amount) => sum + amount, 0),
        months: value.count,
        trend: trend as 'up' | 'down' | 'stable',
      }
    })
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 6)
})

const variableHistoryChartItems = computed(() =>
  variableHistory.value.map(item => ({
    label: item.name,
    value: item.avg,
    colorVar: '--color-variable',
  }))
)

const tips = computed(() => {
  const result: { type: 'success' | 'warning' | 'danger' | 'info'; icon: string; text: string }[] = []

  if (currentSummary.value.total > 0 && currentSummary.value.remaining === 0) {
    result.push({ type: 'success', icon: '✓', text: 'Todas as contas do mes estao quitadas.' })
  }

  if (currentTotalIncome.value > 0 && balance.value > 0) {
    result.push({ type: 'success', icon: '💰', text: `Sobra de ${fmt(balance.value)} neste mes.` })
  }

  if (currentTotalIncome.value > 0 && balance.value < 0) {
    result.push({ type: 'danger', icon: '⚠', text: `Gastos acima da renda em ${fmt(Math.abs(balance.value))}.` })
  }

  for (const limit of limitsStatus.value) {
    if (limit.exceeded) {
      result.push({ type: 'danger', icon: '🚨', text: `Limite "${limit.name}" ultrapassado: ${limit.pct}%.` })
    } else if (limit.pct >= limit.alertAt) {
      result.push({ type: 'warning', icon: '⚡', text: `"${limit.name}" em ${limit.pct}% do limite.` })
    }
  }

  const goodCards = cardBuyingTips.value.filter(card => card.isAfterClosing)
  if (goodCards.length > 0) {
    result.push({
      type: 'info',
      icon: '💳',
      text: `Bom momento para compras em ${goodCards.map(card => card.name).join(', ')}.`,
    })
  }

  if (store.incomeTemplates.length === 0) {
    result.push({ type: 'info', icon: '💡', text: 'Cadastre entradas fixas para destravar os saldos e projecoes.' })
  }

  const negativeMonths = cashFlowProjection.value.filter(month => !month.isCurrent && month.balance < 0)
  if (negativeMonths.length > 0) {
    result.push({ type: 'warning', icon: '📉', text: `${negativeMonths.length} mes(es) projetados com saldo negativo.` })
  }

  return result
})

const totalDebt = computed(() =>
  Object.values(store.months)
    .flatMap(month => month.expenses)
    .filter(expense => !expense.paid && expense.category === 'loans')
    .reduce((sum, expense) => sum + expense.amount, 0)
)

const activeData = computed(() => store.months[activeKey.value])
const biggestExpense = computed(() =>
  activeData.value
    ? [...activeData.value.expenses].sort((a, b) => b.amount - a.amount)[0] || null
    : null
)

const goalsProgress = computed(() => {
  const goals = store.savingsGoals
  if (!goals.length) return null

  const totalTarget = goals.reduce((sum, goal) => sum + goal.targetAmount, 0)
  const totalCurrent = goals.reduce((sum, goal) => sum + goal.currentAmount, 0)
  const pct = totalTarget > 0 ? Math.round((totalCurrent / totalTarget) * 100) : 0
  const closest = goals
    .filter(goal => goal.targetDate && goal.currentAmount < goal.targetAmount)
    .sort((a, b) => (a.targetDate || '').localeCompare(b.targetDate || ''))[0] || null

  return {
    total: goals.length,
    totalTarget,
    totalCurrent,
    pct,
    closest,
    closestRemaining: closest ? Math.max(closest.targetAmount - closest.currentAmount, 0) : 0,
  }
})

const goalsRingSegments = computed(() => {
  if (!goalsProgress.value) return []

  return [
    { label: 'Guardado', value: goalsProgress.value.totalCurrent, colorVar: '--color-success' },
    {
      label: 'Restante',
      value: Math.max(goalsProgress.value.totalTarget - goalsProgress.value.totalCurrent, 0),
      colorVar: '--color-surface-3',
    },
  ]
})

const wishlistSummary = computed(() => {
  const items = store.wishlist
  if (!items.length) return null

  const pending = items.filter(item => !item.purchased)
  const totalPending = pending.reduce((sum, item) => sum + item.estimatedPrice, 0)
  const highPriority = pending.filter(item => item.priority === 'high')
  const mediumPriority = pending.filter(item => item.priority === 'medium')
  const lowPriority = pending.filter(item => item.priority === 'low')
  const cheapest = pending.length > 0
    ? pending.reduce((min, item) => item.estimatedPrice < min.estimatedPrice ? item : min)
    : null
  const availableNow = Math.max(balance.value, 0)
  const nextPossible = pending
    .filter(item => item.estimatedPrice <= availableNow)
    .sort((a, b) => a.estimatedPrice - b.estimatedPrice)[0] || null

  return {
    pendingCount: pending.length,
    purchasedCount: items.length - pending.length,
    totalPending,
    highPriorityCount: highPriority.length,
    mediumPriorityCount: mediumPriority.length,
    lowPriorityCount: lowPriority.length,
    cheapest,
    nextPossible,
    gapToCheapest: cheapest ? Math.max(cheapest.estimatedPrice - availableNow, 0) : 0,
  }
})

const wishlistPrioritySegments = computed(() => {
  if (!wishlistSummary.value) return []

  return [
    { label: 'Alta', value: wishlistSummary.value.highPriorityCount, colorVar: '--color-danger' },
    { label: 'Media', value: wishlistSummary.value.mediumPriorityCount, colorVar: '--color-warning' },
    { label: 'Baixa', value: wishlistSummary.value.lowPriorityCount, colorVar: '--color-accent' },
  ]
})

const quickActionItems = computed(() =>
  buildQuickActionItems(currentData.value, store.templates, store.cards),
)

const weeklySummary = computed(() =>
  calculateWeeklySummary({
    month: currentData.value,
    totalIncome: currentTotalIncome.value,
    calendarYear: currentYear,
    calendarMonth: currentMonth,
    todayDay: today,
  }),
)

const cutAnalysis = computed(() =>
  buildCutAnalysis(currentData.value?.expenses || []),
)

const cutAnalysisChartItems = computed(() =>
  [
    { label: 'Essencial', value: cutAnalysis.value.essentialTotal, colorVar: '--color-success' },
    { label: 'Lazer', value: cutAnalysis.value.leisureTotal, colorVar: '--color-warning' },
    { label: 'Pode cortar', value: cutAnalysis.value.cuttableTotal, colorVar: '--color-danger' },
  ].filter(item => item.value > 0),
)

function quickActionCategoryLabel(category: keyof typeof catMeta) {
  return catMeta[category]?.label || 'Categoria'
}

function quickActionCategoryDotClass(category: keyof typeof catMeta) {
  if (category === 'cards') return 'dot-cards'
  if (category === 'fixed') return 'dot-fixed'
  if (category === 'loans') return 'dot-loans'
  return 'dot-accent'
}

function markQuickActionPaid(expenseId: string) {
  store.togglePaid(activeKey.value, expenseId)
}
</script>

<template>
  <div class="dashboard space-y-6">
    <div v-if="tips.length > 0" class="flex flex-wrap gap-1.5">
      <span
        v-for="(tip, index) in tips" :key="index"
        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium"
        :style="{
          success: 'background-color: color-mix(in srgb, var(--color-success) 12%, var(--color-surface)); color: var(--color-success); border: 1px solid color-mix(in srgb, var(--color-success) 20%, var(--color-border));',
          warning: 'background-color: color-mix(in srgb, var(--color-warning) 12%, var(--color-surface)); color: var(--color-warning); border: 1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border));',
          danger: 'background-color: color-mix(in srgb, var(--color-danger) 12%, var(--color-surface)); color: var(--color-danger); border: 1px solid color-mix(in srgb, var(--color-danger) 20%, var(--color-border));',
          info: 'background-color: color-mix(in srgb, var(--color-accent) 12%, var(--color-surface)); color: var(--color-accent); border: 1px solid color-mix(in srgb, var(--color-accent) 20%, var(--color-border));',
        }[tip.type]"
      >
        <span>{{ tip.icon }}</span>
        <span>{{ tip.text }}</span>
      </span>
    </div>

    <div
      class="relative overflow-hidden rounded-2xl p-6 border"
      style="background: linear-gradient(135deg, color-mix(in srgb, var(--color-accent) 20%, var(--color-surface)), var(--color-surface), color-mix(in srgb, var(--color-fixed) 15%, var(--color-surface))); border-color: color-mix(in srgb, var(--color-accent) 30%, var(--color-border));"
    >
      <div class="absolute -top-10 -right-10 w-48 h-48 rounded-full blur-3xl pointer-events-none" style="background-color: var(--color-accent-glow);" />
      <div class="absolute -bottom-10 -left-10 w-48 h-48 rounded-full blur-3xl pointer-events-none" style="background-color: color-mix(in srgb, var(--color-fixed) 20%, transparent);" />

      <div class="relative">
        <div class="flex items-center justify-between mb-5">
          <div>
            <p class="text-xs font-medium uppercase tracking-wider mb-1 s-accent">
              {{ isShowingNext ? 'Proximo mes' : 'Mes atual' }}
            </p>
            <h2 class="text-2xl font-bold s-text">{{ MONTH_NAMES[activeMonth.month - 1] }} {{ activeMonth.year }}</h2>
            <p v-if="isShowingNext" class="text-xs s-faint mt-0.5">
              {{ MONTH_NAMES[currentMonth - 1] }} finalizado
            </p>
          </div>

          <NuxtLink
            :to="`/month/${activeMonth.year}/${activeMonth.month}`"
            class="flex items-center gap-1.5 text-sm transition-colors s-accent hover:s-text"
          >
            Ver detalhe
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </NuxtLink>
        </div>

        <div v-if="!currentData" class="text-center py-4">
          <p class="s-muted mb-4">Nenhum dado para este mes ainda.</p>
          <button @click="store.createMonth(activeMonth.year, activeMonth.month)" class="btn btn-primary mx-auto">
            + Criar {{ MONTH_NAMES[activeMonth.month - 1] }}
          </button>
        </div>

        <template v-else>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
            <div>
              <p class="text-xs s-muted mb-1">Gastos</p>
              <p class="font-mono text-xl font-bold s-text">{{ fmt(currentSummary.total) }}</p>
            </div>
            <div>
              <p class="text-xs s-muted mb-1">Pago</p>
              <p class="font-mono text-xl font-bold s-success">{{ fmt(currentSummary.paid) }}</p>
            </div>
            <div>
              <p class="text-xs s-muted mb-1">Entradas</p>
              <p class="font-mono text-xl font-bold" style="color: var(--color-success);">
                {{ currentTotalIncome > 0 ? fmt(currentTotalIncome) : '—' }}
              </p>
            </div>
            <div>
              <p class="text-xs s-muted mb-1">Saldo</p>
              <p
                class="font-mono text-xl font-bold"
                :style="balance >= 0 ? 'color: var(--color-success)' : 'color: var(--color-danger)'"
              >
                {{ currentTotalIncome > 0 ? (balance >= 0 ? '+' : '') + fmt(balance) : '—' }}
              </p>
            </div>
          </div>

          <div class="mb-5">
            <div class="flex justify-between text-xs s-muted mb-2">
              <span>Pagamento {{ paidPercent }}%</span>
              <span>Falta {{ fmt(currentSummary.remaining) }}</span>
            </div>
            <div class="h-2.5 rounded-full overflow-hidden" style="background-color: var(--color-surface-3);">
              <div
                class="h-full rounded-full transition-all duration-700"
                :style="{ width: `${paidPercent}%`, backgroundColor: paidPercent === 100 ? 'var(--color-success)' : 'var(--color-accent)' }"
              />
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            <div
              v-for="item in categoryItems" :key="item.key"
              class="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border"
              :style="`border-color: color-mix(in srgb, ${item.meta?.colorVar} 30%, transparent); background-color: color-mix(in srgb, ${item.meta?.colorVar} 12%, transparent);`"
            >
              <span>{{ item.meta?.icon }}</span>
              <span :style="`color: ${item.meta?.colorVar}`">{{ item.meta?.label }}</span>
              <span class="s-text-2 font-mono">{{ fmt(item.amount) }}</span>
            </div>
          </div>
        </template>
      </div>
    </div>

    <div v-if="currentData" class="grid grid-cols-1 xl:grid-cols-5 gap-4">
      <div class="card xl:col-span-2">
        <div class="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 class="text-sm font-semibold s-text-2">Por categoria</h3>
            <p class="text-xs s-faint mt-0.5">Distribuicao do mes atual</p>
          </div>
          <span class="text-xs font-mono s-faint">{{ fmt(currentSummary.total) }}</span>
        </div>

        <ClientOnly>
          <div class="h-52">
            <DonutChart :by-category="currentSummary.byCategory" />
          </div>
        </ClientOnly>

        <div class="mt-4 grid gap-2">
          <div
            v-for="item in categoryItems" :key="item.key"
            class="flex items-center justify-between rounded-xl px-3 py-2"
            style="background-color: var(--color-surface-2);"
          >
            <div class="flex items-center gap-2">
              <div class="w-2.5 h-2.5 rounded-full flex-shrink-0" :style="`background-color: ${item.meta?.colorVar}`" />
              <span class="text-xs s-muted">{{ item.meta?.label }}</span>
            </div>
            <div class="text-right">
              <span class="text-xs font-mono font-semibold" :style="`color: ${item.meta?.colorVar}`">{{ fmt(item.amount) }}</span>
              <span class="text-xs s-faint ml-1">{{ item.pct }}%</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card xl:col-span-3">
        <div class="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 class="text-sm font-semibold s-text-2">Evolucao dos ultimos 6 meses</h3>
            <p class="text-xs s-faint mt-0.5">Total, pago e entradas por mes</p>
          </div>
          <NuxtLink to="/planning" class="text-xs s-accent transition-colors hover:s-text">
            Abrir planejamento
          </NuxtLink>
        </div>

        <ClientOnly>
          <div class="h-72">
            <BarEvolutionChart :months="last6Months" />
          </div>
        </ClientOnly>
      </div>
    </div>

    <div v-if="currentData" class="dashboard_ops_grid grid grid-cols-1 xl:grid-cols-5 gap-4">
      <article class="dashboard_panel dashboard_panel--quick card xl:col-span-2">
        <div class="dashboard_panel_header">
          <div>
            <h3 class="dashboard_panel_title text-sm font-semibold s-text-2">Quick actions</h3>
            <p class="dashboard_panel_text text-xs s-faint mt-0.5">Marque despesas como pagas sem abrir o mes.</p>
          </div>
          <NuxtLink :to="`/month/${activeMonth.year}/${activeMonth.month}`" class="text-xs s-accent transition-colors hover:s-text">
            Abrir mes
          </NuxtLink>
        </div>

        <div v-if="quickActionItems.length > 0" class="dashboard_quick_list">
          <div v-for="item in quickActionItems" :key="item.id" class="dashboard_quick_item surface-panel">
            <div class="dashboard_quick_item_main">
              <div class="dashboard_quick_item_info">
                <div class="dashboard_quick_item_heading">
                  <span class="dashboard_quick_item_dot" :class="quickActionCategoryDotClass(item.category)" />
                  <strong class="dashboard_quick_item_name s-text">{{ item.name }}</strong>
                </div>
                <p class="dashboard_quick_item_meta s-faint">
                  {{ quickActionCategoryLabel(item.category) }} · {{ item.dueLabel }}
                </p>
                <div v-if="item.tags.length > 0" class="dashboard_quick_tags">
                  <span
                    v-for="tag in item.tags"
                    :key="`${item.id}-${tag}`"
                    class="dashboard_quick_tag"
                    :class="EXPENSE_TAG_META[tag].toneClass"
                  >
                    {{ EXPENSE_TAG_META[tag].label }}
                  </span>
                </div>
              </div>

              <div class="dashboard_quick_item_values">
                <strong class="dashboard_quick_item_amount s-text">{{ fmt(item.amount) }}</strong>
                <button type="button" class="btn-primary" @click="markQuickActionPaid(item.id)">Marcar pago</button>
              </div>
            </div>
          </div>
        </div>

        <p v-else class="dashboard_panel_empty soft-success">
          Nenhuma despesa pendente para agir agora neste mes.
        </p>
      </article>

      <article class="dashboard_panel dashboard_panel--weekly card xl:col-span-1">
        <div class="dashboard_panel_header">
          <div>
            <h3 class="dashboard_panel_title text-sm font-semibold s-text-2">Resumo semanal</h3>
            <p class="dashboard_panel_text text-xs s-faint mt-0.5">Ultimos 7 dias com base na atividade registrada.</p>
          </div>
        </div>

        <template v-if="weeklySummary">
          <div class="dashboard_weekly_kpi soft-accent-subtle">
            <span class="dashboard_weekly_label s-faint">Dias {{ weeklySummary.weekStartDay }} a {{ weeklySummary.weekEndDay }}</span>
            <strong class="dashboard_weekly_value s-text">{{ fmt(weeklySummary.weekSpent) }}</strong>
            <span class="dashboard_weekly_meta s-muted">media {{ fmt(weeklySummary.averagePerDay) }}/dia</span>
          </div>

            <div class="dashboard_weekly_stats">
              <div class="dashboard_weekly_stat surface-panel">
                <span class="dashboard_weekly_stat_label s-faint">
                  {{ weeklySummary.remainingBalance >= 0 ? 'Sobra no mes' : 'Falta no mes' }}
                </span>
                <strong :class="weeklySummary.remainingBalance >= 0 ? 's-success' : 's-danger'">
                  {{ fmt(Math.abs(weeklySummary.remainingBalance)) }}
                </strong>
              </div>
            <div class="dashboard_weekly_stat surface-panel">
              <span class="dashboard_weekly_stat_label s-faint">Dias restantes</span>
              <strong class="s-text">{{ weeklySummary.daysLeftInMonth }}</strong>
            </div>
          </div>

          <div v-if="weeklySummary.topItems.length > 0" class="dashboard_weekly_top">
            <div
              v-for="item in weeklySummary.topItems"
              :key="item.name"
              class="dashboard_weekly_top_item surface-panel"
            >
              <span class="dashboard_weekly_top_name s-text">{{ item.name }}</span>
              <strong class="dashboard_weekly_top_amount s-text">{{ fmt(item.amount) }}</strong>
            </div>
          </div>
        </template>

        <p v-else class="dashboard_panel_empty soft-muted-strong">
          Ainda nao ha atividade suficiente para calcular a semana.
        </p>
      </article>

      <article class="dashboard_panel dashboard_panel--cut card xl:col-span-2">
        <div class="dashboard_panel_header">
          <div>
            <h3 class="dashboard_panel_title text-sm font-semibold s-text-2">Analise de corte</h3>
            <p class="dashboard_panel_text text-xs s-faint mt-0.5">Leitura rapida por tags: essencial, lazer e pode cortar.</p>
          </div>
          <span class="text-xs font-mono s-faint">{{ fmt(cutAnalysis.totalTagged) }}</span>
        </div>

        <template v-if="cutAnalysis.totalTagged > 0">
          <ClientOnly>
            <div class="dashboard_cut_chart">
              <HorizontalValueChart :items="cutAnalysisChartItems" value-mode="currency" />
            </div>
          </ClientOnly>

          <div class="dashboard_cut_summary">
            <div class="dashboard_cut_summary_card soft-danger">
              <span class="dashboard_cut_summary_label s-faint">Pode cortar</span>
              <strong class="dashboard_cut_summary_value s-text">{{ fmt(cutAnalysis.cuttableTotal) }}</strong>
              <span class="dashboard_cut_summary_meta s-muted">{{ cutAnalysis.cuttableShare }}% do total tagueado</span>
            </div>
            <div class="dashboard_cut_summary_card surface-panel">
              <span class="dashboard_cut_summary_label s-faint">Essencial</span>
              <strong class="dashboard_cut_summary_value s-text">{{ fmt(cutAnalysis.essentialTotal) }}</strong>
              <span class="dashboard_cut_summary_meta s-muted">Base que tende a nao ser negociavel</span>
            </div>
          </div>

          <div v-if="cutAnalysis.topCuttable.length > 0" class="dashboard_cut_list">
            <div
              v-for="expense in cutAnalysis.topCuttable"
              :key="expense.id"
              class="dashboard_cut_item surface-panel"
            >
              <div>
                <p class="dashboard_cut_item_name s-text">{{ expense.name }}</p>
                <p class="dashboard_cut_item_meta s-faint">{{ quickActionCategoryLabel(expense.category) }}</p>
              </div>
              <strong class="dashboard_cut_item_amount s-text">{{ fmt(expense.amount) }}</strong>
            </div>
          </div>
        </template>

        <p v-else class="dashboard_panel_empty soft-muted-strong">
          Marque tags nas despesas para destravar a analise de corte.
        </p>
      </article>
    </div>

    <div class="grid grid-cols-1 xl:grid-cols-5 gap-4">
      <div class="card xl:col-span-3">
        <div class="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 class="text-sm font-semibold s-text-2">Projecao de fluxo de caixa</h3>
            <p class="text-xs s-faint mt-0.5">Mes atual + proximos 4 meses</p>
          </div>
          <div class="text-right">
            <p class="text-xs s-muted">Saldo acumulado</p>
            <p
              class="font-mono font-bold text-sm"
              :style="projectedBalance4m >= 0 ? 'color: var(--color-success)' : 'color: var(--color-danger)'"
            >{{ projectedBalance4m >= 0 ? '+' : '' }}{{ fmt(projectedBalance4m) }}</p>
          </div>
        </div>

        <ClientOnly>
          <div class="h-72">
            <CashFlowProjectionChart :months="cashFlowProjection" />
          </div>
        </ClientOnly>

        <div class="mt-4 grid grid-cols-2 md:grid-cols-5 gap-2">
          <div
            v-for="month in cashFlowProjection" :key="month.fullLabel"
            class="rounded-xl border px-3 py-2"
            :style="month.isCurrent
              ? 'border-color: var(--color-accent); background-color: color-mix(in srgb, var(--color-accent) 8%, var(--color-surface));'
              : 'border-color: var(--color-border); background-color: var(--color-surface-2);'"
          >
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="text-xs font-medium" :class="month.isCurrent ? 's-accent' : 's-muted'">{{ month.label }}</span>
              <span v-if="!month.hasData" class="text-[10px] s-faint uppercase tracking-wide">proj.</span>
            </div>
            <p class="text-xs s-faint">Entradas {{ fmt(month.income) }}</p>
            <p class="text-xs s-faint">Gastos {{ fmt(month.expenses) }}</p>
            <p
              class="font-mono text-sm font-semibold mt-1"
              :style="month.balance >= 0 ? 'color: var(--color-success)' : 'color: var(--color-danger)'"
            >{{ month.balance >= 0 ? '+' : '' }}{{ fmt(month.balance) }}</p>
          </div>
        </div>
      </div>

      <NuxtLink to="/goals" class="card block transition-colors hover:s-border-2 xl:col-span-1" style="text-decoration: none;">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h3 class="text-sm font-semibold s-text-2">Metas de poupanca</h3>
            <p class="text-xs s-faint mt-0.5">Progresso geral + meta mais proxima</p>
          </div>
          <svg class="w-4 h-4 s-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </div>

        <template v-if="goalsProgress">
          <div class="grid grid-cols-[7rem,1fr] gap-4 items-center">
            <ClientOnly>
              <div class="w-28 h-28 mx-auto">
                <MiniDonutChart :segments="goalsRingSegments" value-mode="currency">
                  <div class="text-center">
                    <p class="text-[11px] uppercase tracking-wide s-faint">Geral</p>
                    <p class="font-mono text-lg font-bold s-text">{{ goalsProgress.pct }}%</p>
                  </div>
                </MiniDonutChart>
              </div>
            </ClientOnly>

            <div class="space-y-3">
              <div>
                <p class="font-mono text-lg font-bold s-text">{{ fmt(goalsProgress.totalCurrent) }}</p>
                <p class="text-xs s-faint">de {{ fmt(goalsProgress.totalTarget) }} · {{ goalsProgress.total }} meta{{ goalsProgress.total !== 1 ? 's' : '' }}</p>
              </div>

              <div v-if="goalsProgress.closest" class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
                <p class="text-xs s-faint">Mais proxima</p>
                <p class="text-sm font-medium s-text">{{ goalsProgress.closest.name }}</p>
                <p class="text-xs s-faint mt-1">
                  Faltam {{ fmt(goalsProgress.closestRemaining) }}
                  <template v-if="goalsProgress.closest.targetDate"> · prazo {{ goalsProgress.closest.targetDate }}</template>
                </p>
              </div>
            </div>
          </div>
        </template>

        <p v-else class="text-xs s-faint">Nenhuma meta cadastrada. Clique para criar.</p>
      </NuxtLink>

      <NuxtLink to="/wishlist" class="card block transition-colors hover:s-border-2 xl:col-span-1" style="text-decoration: none;">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h3 class="text-sm font-semibold s-text-2">Wishlist</h3>
            <p class="text-xs s-faint mt-0.5">Prioridades + proximo item possivel</p>
          </div>
          <svg class="w-4 h-4 s-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </div>

        <template v-if="wishlistSummary">
          <div class="grid grid-cols-[7rem,1fr] gap-4 items-center">
            <ClientOnly>
              <div class="w-28 h-28 mx-auto">
                <MiniDonutChart :segments="wishlistPrioritySegments">
                  <div class="text-center">
                    <p class="text-[11px] uppercase tracking-wide s-faint">Pendentes</p>
                    <p class="font-mono text-lg font-bold s-text">{{ wishlistSummary.pendingCount }}</p>
                  </div>
                </MiniDonutChart>
              </div>
            </ClientOnly>

            <div class="space-y-3">
              <div>
                <p class="font-mono text-lg font-bold s-text">{{ fmt(wishlistSummary.totalPending) }}</p>
                <p class="text-xs s-faint">
                  {{ wishlistSummary.pendingCount }} pendente{{ wishlistSummary.pendingCount !== 1 ? 's' : '' }}
                  · {{ wishlistSummary.purchasedCount }} comprado{{ wishlistSummary.purchasedCount !== 1 ? 's' : '' }}
                </p>
              </div>

              <div
                v-if="wishlistSummary.nextPossible"
                class="rounded-xl px-3 py-2"
                style="background-color: color-mix(in srgb, var(--color-success) 10%, var(--color-surface));"
              >
                <p class="text-xs" style="color: var(--color-success);">Possivel agora</p>
                <p class="text-sm font-medium s-text">{{ wishlistSummary.nextPossible.name }}</p>
                <p class="text-xs s-faint mt-1">{{ fmt(wishlistSummary.nextPossible.estimatedPrice) }}</p>
              </div>

              <div v-else-if="wishlistSummary.cheapest" class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
                <p class="text-xs s-faint">Mais proximo da realidade</p>
                <p class="text-sm font-medium s-text">{{ wishlistSummary.cheapest.name }}</p>
                <p class="text-xs s-faint mt-1">
                  Faltam {{ fmt(wishlistSummary.gapToCheapest) }} para chegar em {{ fmt(wishlistSummary.cheapest.estimatedPrice) }}
                </p>
              </div>
            </div>
          </div>
        </template>

        <p v-else class="text-xs s-faint">Nenhum item na wishlist. Clique para adicionar.</p>
      </NuxtLink>
    </div>

    <div class="grid grid-cols-1 xl:grid-cols-5 gap-4">
      <div class="card xl:col-span-3">
        <div class="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 class="text-sm font-semibold s-text-2">Gastos variaveis recorrentes</h3>
            <p class="text-xs s-faint mt-0.5">Top 6 pela media mensal dos ultimos meses</p>
          </div>
          <span class="text-xs s-faint">{{ variableHistory.length }} item{{ variableHistory.length !== 1 ? 's' : '' }}</span>
        </div>

        <template v-if="variableHistory.length > 0">
          <ClientOnly>
            <div class="h-72">
              <HorizontalValueChart :items="variableHistoryChartItems" value-mode="currency" />
            </div>
          </ClientOnly>

          <div class="mt-4 grid gap-2 sm:grid-cols-2">
            <div
              v-for="item in variableHistory.slice(0, 4)" :key="item.name"
              class="rounded-xl px-3 py-2 flex items-center justify-between"
              style="background-color: var(--color-surface-2);"
            >
              <div class="min-w-0">
                <p class="text-sm font-medium s-text truncate">{{ item.name }}</p>
                <p class="text-xs s-faint">{{ item.months }} meses acompanhados</p>
              </div>
              <div class="text-right flex-shrink-0">
                <p class="font-mono text-sm font-semibold" style="color: var(--color-variable);">{{ fmt(item.avg) }}</p>
                <p
                  class="text-xs"
                  :style="item.trend === 'up'
                    ? 'color: var(--color-danger)'
                    : item.trend === 'down'
                      ? 'color: var(--color-success)'
                      : 'color: var(--color-text-faint)'"
                >
                  {{ item.trend === 'up' ? 'Subindo' : item.trend === 'down' ? 'Caindo' : 'Estavel' }}
                </p>
              </div>
            </div>
          </div>
        </template>

        <p v-else class="text-xs s-faint">Ainda nao ha historico suficiente para montar o grafico.</p>
      </div>

      <div class="space-y-4 xl:col-span-2">
        <div v-if="limitsStatus.length > 0" class="card">
          <h3 class="text-sm font-semibold s-text-2 mb-4">Limites de gasto — {{ MONTH_NAMES[activeMonth.month - 1] }}</h3>
          <div class="space-y-3">
            <div v-for="limit in limitsStatus" :key="limit.name" class="space-y-1">
              <div class="flex items-center justify-between">
                <span class="text-sm s-text">{{ limit.name }}</span>
                <div class="text-right">
                  <span
                    class="text-sm font-mono font-semibold"
                    :style="limit.exceeded ? 'color: var(--color-danger)' : limit.pct >= limit.alertAt ? 'color: var(--color-warning)' : 'color: var(--color-text)'"
                  >{{ fmt(limit.spent) }}</span>
                  <span class="text-xs s-faint"> / {{ fmt(limit.limit) }}</span>
                </div>
              </div>
              <div class="h-2 rounded-full overflow-hidden" style="background-color: var(--color-surface-2);">
                <div
                  class="h-full rounded-full transition-all duration-500"
                  :style="{
                    width: `${Math.min(limit.pct, 100)}%`,
                    backgroundColor: limit.exceeded ? 'var(--color-danger)' : limit.pct >= limit.alertAt ? 'var(--color-warning)' : 'var(--color-accent)',
                  }"
                />
              </div>
              <div class="flex justify-between text-xs">
                <span class="s-faint">{{ limit.pct }}%</span>
                <span
                  :style="limit.exceeded ? 'color: var(--color-danger)' : limit.pct >= limit.alertAt ? 'color: var(--color-warning)' : 'color: var(--color-text-faint)'"
                >{{ limit.exceeded ? 'Excedido' : limit.pct >= limit.alertAt ? 'Atencao' : 'OK' }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <h3 class="text-sm font-semibold s-text-2 mb-3">Snapshot rapido</h3>

          <div class="grid grid-cols-2 gap-3">
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-muted">Dividas abertas</p>
              <p class="font-mono font-bold text-sm c-loans">{{ fmt(totalDebt) }}</p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-muted">Maior gasto</p>
              <p class="font-mono font-bold text-sm s-text">{{ biggestExpense ? fmt(biggestExpense.amount) : '—' }}</p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-muted">Entradas fixas</p>
              <p class="font-mono font-bold text-sm" style="color: var(--color-success);">{{ fmt(activeFixedIncomeTotal) }}</p>
            </div>
            <div class="rounded-xl px-3 py-2" style="background-color: var(--color-surface-2);">
              <p class="text-xs s-muted">Fixos mensais</p>
              <p class="font-mono font-bold text-sm c-fixed">{{ fmt(activeFixedExpenseTotal) }}</p>
            </div>
          </div>

          <div v-if="cardBuyingTips.length > 0" class="mt-4 pt-4 border-t s-border">
            <div class="flex items-center justify-between mb-2">
              <h4 class="text-xs font-semibold uppercase tracking-wide s-muted">Cartoes</h4>
              <span class="text-xs s-faint">{{ cardBuyingTips.length }} ativo{{ cardBuyingTips.length !== 1 ? 's' : '' }}</span>
            </div>

            <div class="space-y-2">
              <div
                v-for="card in cardBuyingTips" :key="card.name"
                class="flex items-center justify-between gap-3 rounded-xl px-3 py-2"
                :style="card.isAfterClosing
                  ? 'background-color: color-mix(in srgb, var(--color-success) 8%, var(--color-surface));'
                  : 'background-color: var(--color-surface-2);'"
              >
                <div class="min-w-0">
                  <p class="text-sm font-medium s-text truncate">{{ card.name }}</p>
                  <p class="text-xs s-faint">Fecha dia {{ card.closingDay }}<template v-if="card.dueDay"> · vence {{ card.dueDay }}</template></p>
                </div>
                <span
                  class="text-xs font-medium flex-shrink-0"
                  :style="card.isAfterClosing ? 'color: var(--color-success)' : 'color: var(--color-text-muted)'"
                >{{ card.isAfterClosing ? 'Bom momento' : `${card.daysToClose}d` }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.dashboard_panel,
.dashboard_quick_item,
.dashboard_weekly_kpi,
.dashboard_weekly_stat,
.dashboard_weekly_top_item,
.dashboard_cut_summary_card,
.dashboard_cut_item,
.dashboard_panel_empty {
  display: grid;
  gap: 0.35rem;
}

.dashboard_panel_empty,
.dashboard_weekly_kpi,
.dashboard_weekly_stat,
.dashboard_weekly_top_item,
.dashboard_cut_summary_card,
.dashboard_quick_item,
.dashboard_cut_item {
  padding: 0.9rem 1rem;
  border-radius: 1rem;
}

.dashboard_panel_header,
.dashboard_quick_item_main,
.dashboard_cut_item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.9rem;
}

.dashboard_quick_list,
.dashboard_weekly_stats,
.dashboard_weekly_top,
.dashboard_cut_summary,
.dashboard_cut_list {
  display: grid;
  gap: 0.75rem;
}

.dashboard_weekly_stats,
.dashboard_cut_summary {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.dashboard_quick_item_heading,
.dashboard_quick_tags {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
  align-items: center;
}

.dashboard_quick_item_values {
  display: grid;
  gap: 0.5rem;
  justify-items: end;
}

.dashboard_quick_item_dot {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 999px;
  flex-shrink: 0;
}

.dashboard_quick_tag {
  padding: 0.22rem 0.5rem;
  border-radius: 999px;
  font-size: 0.67rem;
  font-weight: 700;
}

.dashboard_cut_chart {
  min-height: 260px;
}

@media (max-width: 767px) {
  .dashboard_panel_header,
  .dashboard_quick_item_main,
  .dashboard_cut_item {
    flex-direction: column;
  }

  .dashboard_weekly_stats,
  .dashboard_cut_summary {
    grid-template-columns: 1fr;
  }

  .dashboard_quick_item_values {
    width: 100%;
    justify-items: stretch;
  }
}
</style>
