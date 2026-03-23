<script setup lang="ts">
import GroupedBarChart from '~/components/charts/GroupedBarChart.vue'
import HorizontalValueChart from '~/components/charts/HorizontalValueChart.vue'
import LineTrendChart from '~/components/charts/LineTrendChart.vue'
import type { Expense, Category, Envelope } from '~/stores/finance'
import type { BudgetHistoryMonth, LeftoverSuggestionPlan } from '~/composables/useBudgetPlanner'
import {
  calculateEmergencyReserve,
  calculateSpendingVelocity,
  pickReserveAmount,
  suggestCategoryBudgets,
  suggestLeftoverDistribution,
} from '~/composables/useBudgetPlanner'
import { monthKeyToNumber } from '~/stores/finance'
import { useFinanceStore } from '~/stores/finance'

interface BudgetMonthView extends BudgetHistoryMonth {
  shortLabel: string
  fullLabel: string
  expenses: Expense[]
  variableSuggestionsCount: number
}

type EnvelopeScope = 'none' | 'category' | 'template'

const store = useFinanceStore()

if (import.meta.client) {
  store.loadFromStorage()
}

const now = new Date()
const currentYear = now.getFullYear()
const currentMonth = now.getMonth() + 1
const todayDay = now.getDate()

const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const MONTH_NAMES_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const CATEGORY_ORDER: Category[] = ['cards', 'fixed', 'loans', 'variable']
const CATEGORY_META: Record<Category, { label: string; colorVar: string }> = {
  cards: { label: 'Cartoes', colorVar: '--color-cards' },
  fixed: { label: 'Fixos', colorVar: '--color-fixed' },
  loans: { label: 'Emprestimos', colorVar: '--color-loans' },
  variable: { label: 'Variaveis', colorVar: '--color-variable' },
}

const selectedReferenceKey = ref('')
const selectedTrendCategory = ref<Category>('variable')
const editingBudgetId = ref('')
const editingEnvelopeId = ref('')

const budgetForm = reactive({
  category: 'variable' as Category,
  monthlyAmount: '' as number | string,
  note: '',
  active: true,
})

const envelopeForm = reactive({
  name: '',
  monthlyAllocation: '' as number | string,
  scopeType: 'none' as EnvelopeScope,
  category: 'variable' as Category,
  templateId: '',
  note: '',
  active: true,
})

function mkKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

function nextMonth(year: number, month: number) {
  if (month === 12) return { year: year + 1, month: 1 }
  return { year, month: month + 1 }
}

function fmt(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function fmtSigned(value: number) {
  return `${value >= 0 ? '+' : ''}${fmt(value)}`
}

function percent(value: number | null) {
  if (value == null || Number.isNaN(value)) return '—'
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate()
}

function monthLabel(year: number, month: number) {
  return `${MONTH_NAMES[month - 1]} ${year}`
}

function monthShortLabel(year: number, month: number) {
  return `${MONTH_NAMES_SHORT[month - 1]}/${String(year).slice(-2)}`
}

function progressDayForMonth(key: string) {
  const data = store.months[key]
  if (!data) return 1

  const monthNumber = monthKeyToNumber(key) || 0
  const calendarNumber = monthKeyToNumber(mkKey(currentYear, currentMonth)) || 0

  if (monthNumber < calendarNumber || data.finalized) {
    return daysInMonth(data.year, data.month)
  }

  if (monthNumber === calendarNumber) {
    return todayDay
  }

  const entryDays = data.expenses
    .flatMap(expense => expense.entries?.map(entry => entry.date || '') || [])
    .map((date) => {
      if (!date.startsWith(`${key}-`)) return 0
      return Number(date.slice(-2))
    })
    .filter(day => day > 0)

  return entryDays.length ? Math.max(...entryDays) : 1
}

function budgetToneClass(spent: number, budget: number) {
  if (budget <= 0) return 'surface-panel'
  const pct = (spent / budget) * 100
  if (pct >= 100) return 'soft-danger'
  if (pct >= 80) return 'soft-warning'
  return 'soft-success'
}

function projectedToneClass(projectedPercent: number | null) {
  if (projectedPercent == null) return 'surface-panel'
  if (projectedPercent >= 100) return 'soft-danger'
  if (projectedPercent >= 85) return 'soft-warning'
  return 'soft-success'
}

function reserveToneClass(tone: 'success' | 'warning' | 'danger') {
  if (tone === 'success') return 'soft-success'
  if (tone === 'warning') return 'soft-warning'
  return 'soft-danger'
}

function resetBudgetForm() {
  editingBudgetId.value = ''
  budgetForm.category = 'variable'
  budgetForm.monthlyAmount = ''
  budgetForm.note = ''
  budgetForm.active = true
}

function resetEnvelopeForm() {
  editingEnvelopeId.value = ''
  envelopeForm.name = ''
  envelopeForm.monthlyAllocation = ''
  envelopeForm.scopeType = 'none'
  envelopeForm.category = 'variable'
  envelopeForm.templateId = ''
  envelopeForm.note = ''
  envelopeForm.active = true
}

const actualMonths = computed<BudgetMonthView[]>(() =>
  Object.values(store.months)
    .sort((left, right) => (left.year - right.year) || (left.month - right.month))
    .map((month) => {
      const summary = store.monthSummary(month.key)
      const totalIncome = store.monthTotalIncome(month.key)

      return {
        key: month.key,
        year: month.year,
        month: month.month,
        shortLabel: monthShortLabel(month.year, month.month),
        fullLabel: monthLabel(month.year, month.month),
        total: summary.total,
        balance: totalIncome - summary.total,
        finalized: !!month.finalized,
        byCategory: summary.byCategory,
        expenses: month.expenses,
        variableSuggestionsCount: month.variableSuggestions?.length || 0,
      }
    }),
)

const calendarKey = computed(() => mkKey(currentYear, currentMonth))
const logicalCurrentMonth = computed(() => {
  const calendarData = store.months[calendarKey.value]
  return calendarData?.finalized
    ? nextMonth(currentYear, currentMonth)
    : { year: currentYear, month: currentMonth }
})

const logicalCurrentKey = computed(() => mkKey(logicalCurrentMonth.value.year, logicalCurrentMonth.value.month))

watch(actualMonths, (months) => {
  if (!months.length) return
  if (!months.some(month => month.key === selectedReferenceKey.value)) {
    selectedReferenceKey.value = months.find(month => month.key === logicalCurrentKey.value)?.key
      || months.at(-1)?.key
      || ''
  }
}, { immediate: true })

const selectedReferenceMonth = computed(() =>
  actualMonths.value.find(month => month.key === selectedReferenceKey.value) || actualMonths.value.at(-1) || null,
)

const selectedBudgetHistoryMonths = computed(() => {
  if (!selectedReferenceMonth.value) return []

  const referenceNumber = monthKeyToNumber(selectedReferenceMonth.value.key) || 0
  const base = actualMonths.value.filter(month => (monthKeyToNumber(month.key) || 0) < referenceNumber)
  const finalized = base.filter(month => month.finalized)
  return (finalized.length >= 2 ? finalized : base).slice(-6)
})

const budgetSuggestions = computed(() =>
  suggestCategoryBudgets(selectedBudgetHistoryMonths.value, CATEGORY_ORDER),
)

const suggestionMap = computed(() =>
  Object.fromEntries(budgetSuggestions.value.map(item => [item.category, item])),
)

const selectedReferenceProgressDay = computed(() =>
  selectedReferenceMonth.value ? progressDayForMonth(selectedReferenceMonth.value.key) : 1,
)

const selectedReferenceTotalDays = computed(() =>
  selectedReferenceMonth.value ? daysInMonth(selectedReferenceMonth.value.year, selectedReferenceMonth.value.month) : 30,
)

const budgetRows = computed(() =>
  CATEGORY_ORDER.map((category) => {
    const budget = store.categoryBudgets.find(item => item.category === category && item.active)
    const suggestion = suggestionMap.value[category]
    const spent = selectedReferenceMonth.value?.byCategory[category] || 0
    const budgetAmount = budget?.monthlyAmount || 0
    const velocity = budgetAmount > 0
      ? calculateSpendingVelocity(
        spent,
        budgetAmount,
        selectedReferenceProgressDay.value,
        selectedReferenceTotalDays.value,
      )
      : null

    return {
      category,
      meta: CATEGORY_META[category],
      budget,
      spent,
      budgetAmount,
      remaining: budgetAmount > 0 ? budgetAmount - spent : 0,
      progressPct: budgetAmount > 0 ? Math.round((spent / budgetAmount) * 100) : 0,
      velocity,
      suggestion,
    }
  }).filter(row => row.budget || row.spent > 0 || (row.suggestion?.suggestedAmount || 0) > 0),
)

const configuredBudgetTotal = computed(() =>
  store.categoryBudgets
    .filter(item => item.active)
    .reduce((sum, item) => sum + item.monthlyAmount, 0),
)

const spentBudgetTotal = computed(() =>
  budgetRows.value.reduce((sum, row) => sum + row.spent, 0),
)

const budgetsOnTrack = computed(() =>
  budgetRows.value.filter(row => row.budgetAmount > 0 && row.spent <= row.budgetAmount).length,
)

const projectedOverruns = computed(() =>
  budgetRows.value.filter(row => (row.velocity?.projectedPercent || 0) >= 100).length,
)

const budgetComparisonChartLabels = computed(() => budgetRows.value.map(row => row.meta.label))
const budgetComparisonDatasets = computed(() => [
  {
    label: 'Orcamento',
    values: budgetRows.value.map(row => row.budgetAmount),
    colorVar: '--color-accent',
    alpha: 0.28,
  },
  {
    label: 'Gasto',
    values: budgetRows.value.map(row => row.spent),
    colorVar: '--color-warning',
    alpha: 0.82,
  },
  {
    label: 'Sugestao',
    values: budgetRows.value.map(row => row.suggestion?.suggestedAmount || 0),
    colorVar: '--color-success',
    alpha: 0.55,
  },
])

const velocityChartItems = computed(() =>
  budgetRows.value
    .filter(row => row.budgetAmount > 0 && row.velocity)
    .map(row => ({
      label: row.meta.label,
      value: row.velocity?.projectedPercent || 0,
      colorVar: (row.velocity?.projectedPercent || 0) >= 100
        ? '--color-danger'
        : (row.velocity?.projectedPercent || 0) >= 85
          ? '--color-warning'
          : row.meta.colorVar,
    })),
)

const trendMonths = computed(() => {
  if (!selectedReferenceMonth.value) return []
  const referenceNumber = monthKeyToNumber(selectedReferenceMonth.value.key) || 0
  return actualMonths.value
    .filter(month => (monthKeyToNumber(month.key) || 0) <= referenceNumber)
    .slice(-8)
})

const trendBudgetAmount = computed(() => {
  const existingBudget = store.categoryBudgets.find(item =>
    item.category === selectedTrendCategory.value && item.active,
  )
  return existingBudget?.monthlyAmount || suggestionMap.value[selectedTrendCategory.value]?.suggestedAmount || 0
})

const trendChartDatasets = computed(() => [
  {
    label: CATEGORY_META[selectedTrendCategory.value].label,
    values: trendMonths.value.map(month => month.byCategory[selectedTrendCategory.value] || 0),
    colorVar: CATEGORY_META[selectedTrendCategory.value].colorVar,
    area: true,
  },
  {
    label: 'Teto do orcamento',
    values: trendMonths.value.map(() => trendBudgetAmount.value || null),
    colorVar: '--color-accent',
    dashed: true,
    pointRadius: 2,
  },
])

const templateOptions = computed(() =>
  store.templates
    .map(template => ({
      id: template.id,
      label: template.name,
      category: CATEGORY_META[template.category].label,
    }))
    .sort((left, right) => left.label.localeCompare(right.label)),
)

const envelopeRows = computed(() =>
  store.envelopes
    .filter(envelope => envelope.active)
    .map((envelope) => {
      let spent = 0
      let scopeLabel = 'Livre'

      if (envelope.templateId) {
        const template = store.templates.find(item => item.id === envelope.templateId)
        const expense = selectedReferenceMonth.value?.expenses.find(item => item.templateId === envelope.templateId)
        spent = expense?.amount || 0
        scopeLabel = template ? template.name : 'Template'
      } else if (envelope.category) {
        spent = selectedReferenceMonth.value?.byCategory[envelope.category] || 0
        scopeLabel = CATEGORY_META[envelope.category].label
      }

      return {
        ...envelope,
        spent,
        scopeLabel,
        available: envelope.monthlyAllocation - spent,
        usedPct: envelope.monthlyAllocation > 0 ? Math.round((spent / envelope.monthlyAllocation) * 100) : 0,
      }
    }),
)

const envelopeChartLabels = computed(() => envelopeRows.value.map(row => row.name))
const envelopeChartDatasets = computed(() => [
  {
    label: 'Alocado',
    values: envelopeRows.value.map(row => row.monthlyAllocation),
    colorVar: '--color-accent',
    alpha: 0.28,
  },
  {
    label: 'Consumido',
    values: envelopeRows.value.map(row => row.spent),
    colorVar: '--color-warning',
    alpha: 0.8,
  },
])

const previousMonth = computed(() => {
  const index = actualMonths.value.findIndex(month => month.key === selectedReferenceKey.value)
  return index > 0 ? actualMonths.value[index - 1] || null : null
})

const reserveAmount = computed(() => pickReserveAmount(store.savingsGoals))
const emergencyBaseMonths = computed(() => {
  const pool = selectedBudgetHistoryMonths.value.length > 0
    ? selectedBudgetHistoryMonths.value
    : actualMonths.value.filter(month => month.finalized).slice(-6)
  return pool
})

const emergencyBaseAverage = computed(() => {
  if (!emergencyBaseMonths.value.length) return 0
  return emergencyBaseMonths.value.reduce((sum, month) => sum + month.total, 0) / emergencyBaseMonths.value.length
})

const emergencyReserve = computed(() =>
  calculateEmergencyReserve(reserveAmount.value, emergencyBaseAverage.value, 6),
)

const leftoverSuggestion = computed<LeftoverSuggestionPlan>(() =>
  suggestLeftoverDistribution(
    Math.max(previousMonth.value?.balance || 0, 0),
    store.savingsGoals,
    store.wishlist,
    emergencyReserve.value.monthsCovered,
  ),
)

const leftoverGoalTarget = computed(() =>
  store.savingsGoals.find(goal => goal.id === leftoverSuggestion.value.goalId) || null,
)

const leftoverWishlistTarget = computed(() =>
  store.wishlist.find(item => item.id === leftoverSuggestion.value.wishlistId) || null,
)

const leftoverAutoAllocation = ref<{
  totalAllocated: number
  items: Array<{
    goalId: string
    goalName: string
    amount: number
  }>
} | null>(null)

const canAutoAllocateLeftover = computed(() => {
  const available = Math.max(previousMonth.value?.balance || 0, 0)
  if (available <= 0) return false

  return store.savingsGoals.some(goal => goal.currentAmount < goal.targetAmount)
})

watch(selectedReferenceKey, () => {
  leftoverAutoAllocation.value = null
})

const nextCycle = computed(() => {
  if (!selectedReferenceMonth.value) return logicalCurrentMonth.value
  return nextMonth(selectedReferenceMonth.value.year, selectedReferenceMonth.value.month)
})

const nextCycleKey = computed(() => mkKey(nextCycle.value.year, nextCycle.value.month))
const nextCycleMonthLabel = computed(() => monthLabel(nextCycle.value.year, nextCycle.value.month))
const nextCycleExists = computed(() => !!store.months[nextCycleKey.value])

const nextCycleSuggestions = computed(() => {
  const existingMonth = store.months[nextCycleKey.value]
  if (existingMonth?.variableSuggestions?.length) {
    return existingMonth.variableSuggestions
  }

  return store.recurringVariableSuggestions(nextCycle.value.year, nextCycle.value.month)
})

function submitBudget() {
  const monthlyAmount = Number(budgetForm.monthlyAmount)
  if (!monthlyAmount || monthlyAmount <= 0) return

  const payload = {
    category: budgetForm.category,
    monthlyAmount,
    active: budgetForm.active,
    note: budgetForm.note || undefined,
  }

  if (editingBudgetId.value) {
    store.updateCategoryBudget(editingBudgetId.value, payload)
  } else {
    store.addCategoryBudget(payload)
  }

  resetBudgetForm()
}

function editBudget(id: string) {
  const budget = store.categoryBudgets.find(item => item.id === id)
  if (!budget) return

  editingBudgetId.value = budget.id
  budgetForm.category = budget.category
  budgetForm.monthlyAmount = budget.monthlyAmount
  budgetForm.note = budget.note || ''
  budgetForm.active = budget.active
}

function applySuggestedBudget(category: Category) {
  const suggestion = suggestionMap.value[category]
  if (!suggestion?.suggestedAmount) return

  const existing = store.categoryBudgets.find(item => item.category === category)
  if (existing) {
    store.updateCategoryBudget(existing.id, {
      monthlyAmount: suggestion.suggestedAmount,
      active: true,
    })
    return
  }

  store.addCategoryBudget({
    category,
    monthlyAmount: suggestion.suggestedAmount,
    active: true,
  })
}

function submitEnvelope() {
  const monthlyAllocation = Number(envelopeForm.monthlyAllocation)
  if (!envelopeForm.name.trim() || !monthlyAllocation || monthlyAllocation <= 0) return

  const payload = {
    name: envelopeForm.name.trim(),
    monthlyAllocation,
    category: envelopeForm.scopeType === 'category' ? envelopeForm.category : undefined,
    templateId: envelopeForm.scopeType === 'template' ? envelopeForm.templateId || undefined : undefined,
    active: envelopeForm.active,
    note: envelopeForm.note || undefined,
  }

  if (editingEnvelopeId.value) {
    store.updateEnvelope(editingEnvelopeId.value, payload)
  } else {
    store.addEnvelope(payload)
  }

  resetEnvelopeForm()
}

function detectEnvelopeScope(envelope: Envelope): EnvelopeScope {
  if (envelope.templateId) return 'template'
  if (envelope.category) return 'category'
  return 'none'
}

function editEnvelope(id: string) {
  const envelope = store.envelopes.find(item => item.id === id)
  if (!envelope) return

  editingEnvelopeId.value = envelope.id
  envelopeForm.name = envelope.name
  envelopeForm.monthlyAllocation = envelope.monthlyAllocation
  envelopeForm.scopeType = detectEnvelopeScope(envelope)
  envelopeForm.category = envelope.category || 'variable'
  envelopeForm.templateId = envelope.templateId || ''
  envelopeForm.note = envelope.note || ''
  envelopeForm.active = envelope.active
}

function openNextCycleMonth() {
  if (!nextCycleExists.value) {
    store.createMonth(nextCycle.value.year, nextCycle.value.month)
  }

  navigateTo(`/month/${nextCycle.value.year}/${nextCycle.value.month}`)
}

function autoAllocateLeftoverToGoals() {
  const available = Math.max(previousMonth.value?.balance || 0, 0)
  if (available <= 0) return

  const allocations = store.allocateToGoalsProportionally(available)
  leftoverAutoAllocation.value = {
    totalAllocated: allocations.reduce((sum, item) => sum + item.amount, 0),
    items: allocations.map(item => ({
      goalId: item.goalId,
      goalName: store.savingsGoals.find(goal => goal.id === item.goalId)?.name || 'Meta',
      amount: item.amount,
    })),
  }
}
</script>

<template>
  <div class="budget space-y-6">
    <header class="budget_header card">
      <div class="budget_header_intro">
        <div class="budget_header_eyebrow s-accent">Fase 14</div>
        <h1 class="budget_header_title">Orcamento inteligente</h1>
        <p class="budget_header_description s-muted">
          Teto por categoria, ritmo de gasto, envelopes digitais e sugestoes para abrir o proximo ciclo com mais contexto.
        </p>
      </div>

      <div class="budget_header_controls">
        <label class="budget_header_field">
          <span class="label">Mes de referencia</span>
          <select v-model="selectedReferenceKey" class="input">
            <option v-for="month in actualMonths" :key="month.key" :value="month.key">
              {{ month.fullLabel }}
            </option>
          </select>
        </label>

        <div class="budget_header_reference soft-accent-subtle">
          <span class="budget_header_reference_label s-faint">Atual logico</span>
          <strong class="budget_header_reference_value s-text">
            {{ monthLabel(logicalCurrentMonth.year, logicalCurrentMonth.month) }}
          </strong>
          <span class="budget_header_reference_hint s-faint">Segue a mesma regra da dashboard</span>
        </div>
      </div>
    </header>

    <section class="budget_stats">
      <article class="budget_stat card">
        <span class="budget_stat_label s-faint">Orcamento configurado</span>
        <strong class="budget_stat_value s-text">{{ fmt(configuredBudgetTotal) }}</strong>
        <span class="budget_stat_meta s-muted">{{ store.categoryBudgets.filter(item => item.active).length }} categorias ativas</span>
      </article>

      <article class="budget_stat card">
        <span class="budget_stat_label s-faint">Gasto no recorte</span>
        <strong class="budget_stat_value s-text">{{ fmt(spentBudgetTotal) }}</strong>
        <span class="budget_stat_meta s-muted">{{ selectedReferenceMonth?.fullLabel || 'Sem mes' }}</span>
      </article>

      <article class="budget_stat card">
        <span class="budget_stat_label s-faint">Categorias no trilho</span>
        <strong class="budget_stat_value s-text">{{ budgetsOnTrack }}/{{ budgetRows.length }}</strong>
        <span class="budget_stat_meta s-muted">Comparando gasto x teto configurado</span>
      </article>

      <article class="budget_stat card" :class="projectedOverruns > 0 ? 'soft-warning' : 'soft-success'">
        <span class="budget_stat_label s-faint">Risco no ritmo atual</span>
        <strong class="budget_stat_value s-text">{{ projectedOverruns }}</strong>
        <span class="budget_stat_meta s-muted">Categorias que estouram se nada mudar</span>
      </article>

      <article class="budget_stat card" :class="reserveToneClass(emergencyReserve.tone)">
        <span class="budget_stat_label s-faint">Reserva de emergencia</span>
        <strong class="budget_stat_value s-text">{{ emergencyReserve.monthsCovered.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) }} meses</strong>
        <span class="budget_stat_meta s-muted">Base media: {{ fmt(emergencyReserve.monthlyBase) }}</span>
      </article>
    </section>

    <section class="budget_forms">
      <article class="budget_form_card card">
        <div class="budget_panel_header">
          <div>
            <h2 class="budget_panel_title">Teto por categoria</h2>
            <p class="budget_panel_text s-muted">Orcamento e planejamento. Diferente de limite: aqui entra sugestao historica e velocidade.</p>
          </div>
        </div>

        <div class="budget_form">
          <label class="budget_field">
            <span class="label">Categoria</span>
            <select v-model="budgetForm.category" class="input">
              <option v-for="category in CATEGORY_ORDER" :key="category" :value="category">
                {{ CATEGORY_META[category].label }}
              </option>
            </select>
          </label>

          <label class="budget_field">
            <span class="label">Valor mensal (R$)</span>
            <input v-model="budgetForm.monthlyAmount" class="input" type="number" min="0" step="50" />
          </label>

          <label class="budget_field budget_field--wide">
            <span class="label">Nota</span>
            <input v-model="budgetForm.note" class="input" placeholder="Contexto do teto, buffer, excecoes..." />
          </label>
        </div>

        <div class="budget_form_actions">
          <button type="button" class="btn-ghost" @click="resetBudgetForm">Limpar</button>
          <button type="button" class="btn-primary" @click="submitBudget">
            {{ editingBudgetId ? 'Salvar orcamento' : 'Criar orcamento' }}
          </button>
        </div>
      </article>

      <article class="budget_form_card card">
        <div class="budget_panel_header">
          <div>
            <h2 class="budget_panel_title">Envelope digital</h2>
            <p class="budget_panel_text s-muted">Separe dinheiro por finalidade, categoria ou template especifico do mes.</p>
          </div>
        </div>

        <div class="budget_form">
          <label class="budget_field">
            <span class="label">Nome</span>
            <input v-model="envelopeForm.name" class="input" placeholder="Mercado do mes, Reserva flex..." />
          </label>

          <label class="budget_field">
            <span class="label">Alocacao (R$)</span>
            <input v-model="envelopeForm.monthlyAllocation" class="input" type="number" min="0" step="50" />
          </label>

          <label class="budget_field">
            <span class="label">Escopo</span>
            <select v-model="envelopeForm.scopeType" class="input">
              <option value="none">Livre</option>
              <option value="category">Categoria</option>
              <option value="template">Template</option>
            </select>
          </label>

          <label v-if="envelopeForm.scopeType === 'category'" class="budget_field">
            <span class="label">Categoria</span>
            <select v-model="envelopeForm.category" class="input">
              <option v-for="category in CATEGORY_ORDER" :key="category" :value="category">
                {{ CATEGORY_META[category].label }}
              </option>
            </select>
          </label>

          <label v-if="envelopeForm.scopeType === 'template'" class="budget_field">
            <span class="label">Template</span>
            <select v-model="envelopeForm.templateId" class="input">
              <option value="">Selecionar</option>
              <option v-for="template in templateOptions" :key="template.id" :value="template.id">
                {{ template.label }} · {{ template.category }}
              </option>
            </select>
          </label>

          <label class="budget_field budget_field--wide">
            <span class="label">Nota</span>
            <input v-model="envelopeForm.note" class="input" placeholder="Regra, uso esperado, ajuste do ciclo..." />
          </label>
        </div>

        <div class="budget_form_actions">
          <button type="button" class="btn-ghost" @click="resetEnvelopeForm">Limpar</button>
          <button type="button" class="btn-primary" @click="submitEnvelope">
            {{ editingEnvelopeId ? 'Salvar envelope' : 'Criar envelope' }}
          </button>
        </div>
      </article>
    </section>

    <section class="budget_chart_grid">
      <article class="budget_chart_card card">
        <div class="budget_chart_header">
          <h2 class="budget_chart_title">Orcamento vs gasto</h2>
          <span class="budget_chart_meta s-faint">Teto atual, gasto real e sugestao historica</span>
        </div>
        <div class="budget_chart_canvas budget_chart_canvas--medium">
          <GroupedBarChart :labels="budgetComparisonChartLabels" :datasets="budgetComparisonDatasets" value-mode="currency" />
        </div>
      </article>

      <article class="budget_chart_card card">
        <div class="budget_chart_header">
          <h2 class="budget_chart_title">Ritmo de gasto</h2>
          <span class="budget_chart_meta s-faint">Quanto cada categoria consome do teto projetado</span>
        </div>
        <div class="budget_chart_canvas budget_chart_canvas--medium">
          <HorizontalValueChart :items="velocityChartItems" value-mode="percent" />
        </div>
      </article>

      <article class="budget_chart_card budget_chart_card--wide card">
        <div class="budget_chart_header">
          <h2 class="budget_chart_title">Tendencia da categoria</h2>
          <div class="budget_chart_actions">
            <select v-model="selectedTrendCategory" class="input input--compact">
              <option v-for="category in CATEGORY_ORDER" :key="category" :value="category">
                {{ CATEGORY_META[category].label }}
              </option>
            </select>
          </div>
        </div>
        <div class="budget_chart_canvas">
          <LineTrendChart :labels="trendMonths.map(month => month.shortLabel)" :datasets="trendChartDatasets" value-mode="currency" />
        </div>
      </article>

      <article class="budget_chart_card budget_chart_card--wide card">
        <div class="budget_chart_header">
          <h2 class="budget_chart_title">Envelopes do ciclo</h2>
          <span class="budget_chart_meta s-faint">Alocacao mensal contra consumo observado</span>
        </div>
        <div class="budget_chart_canvas">
          <GroupedBarChart :labels="envelopeChartLabels" :datasets="envelopeChartDatasets" value-mode="currency" />
        </div>
      </article>
    </section>

    <section class="budget_panel_grid">
      <article class="budget_panel card">
        <div class="budget_panel_header">
          <div>
            <h2 class="budget_panel_title">Categorias configuradas</h2>
            <p class="budget_panel_text s-muted">Leitura operacional do teto, sobra e projeção.</p>
          </div>
        </div>

        <div class="budget_row_list">
          <div v-for="row in budgetRows" :key="row.category" class="budget_row" :class="budgetToneClass(row.spent, row.budgetAmount)">
            <div class="budget_row_main">
              <div>
                <p class="budget_row_title s-text">{{ row.meta.label }}</p>
                <p class="budget_row_meta s-faint">
                  gasto {{ fmt(row.spent) }}
                  <template v-if="row.budgetAmount > 0"> · sobra {{ fmt(row.remaining) }}</template>
                </p>
              </div>

              <div class="budget_row_values">
                <strong class="budget_row_value s-text">
                  {{ row.budgetAmount > 0 ? fmt(row.budgetAmount) : 'Sem teto' }}
                </strong>
                <span class="budget_row_pct s-faint">
                  {{ row.budgetAmount > 0 ? `${row.progressPct}%` : 'usa sugestao' }}
                </span>
              </div>
            </div>

            <div class="budget_row_secondary">
              <div class="budget_row_velocity" :class="projectedToneClass(row.velocity?.projectedPercent || null)">
                <span class="budget_row_velocity_label s-faint">Ritmo</span>
                <strong class="budget_row_velocity_value s-text">
                  {{ row.velocity ? fmt(row.velocity.dailyAverage) : '—' }}/dia
                </strong>
                <span class="budget_row_velocity_meta s-muted">
                  <template v-if="row.velocity && row.velocity.projectedPercent != null">
                    projeta {{ fmt(row.velocity.projectedTotal) }} · {{ percent(row.velocity.projectedPercent) }}
                  </template>
                  <template v-else>
                    Defina um teto para destravar a projeção
                  </template>
                </span>
              </div>

              <div class="budget_row_actions">
                <button v-if="row.suggestion?.suggestedAmount" type="button" class="btn-ghost" @click="applySuggestedBudget(row.category)">
                  Usar sugestao
                </button>
                <button v-if="row.budget" type="button" class="btn-ghost" @click="editBudget(row.budget.id)">Editar</button>
                <button v-if="row.budget" type="button" class="btn-danger" @click="store.removeCategoryBudget(row.budget.id)">Excluir</button>
              </div>
            </div>
          </div>

          <div v-if="budgetRows.length === 0" class="budget_empty soft-muted-strong">
            Nenhum orcamento configurado ainda.
          </div>
        </div>
      </article>

      <article class="budget_panel card">
        <div class="budget_panel_header">
          <div>
            <h2 class="budget_panel_title">Envelopes ativos</h2>
            <p class="budget_panel_text s-muted">Separacao visual do que foi reservado para cada finalidade.</p>
          </div>
        </div>

        <div class="budget_envelope_list">
          <div v-for="envelope in envelopeRows" :key="envelope.id" class="budget_envelope surface-panel">
            <div class="budget_envelope_main">
              <div>
                <p class="budget_envelope_title s-text">{{ envelope.name }}</p>
                <p class="budget_envelope_meta s-faint">{{ envelope.scopeLabel }}</p>
              </div>

              <div class="budget_envelope_values">
                <strong class="budget_envelope_value s-text">{{ fmt(envelope.monthlyAllocation) }}</strong>
                <span class="budget_envelope_pct s-faint">{{ envelope.usedPct }}% usado</span>
              </div>
            </div>

            <div class="budget_envelope_footer">
              <span :class="envelope.available >= 0 ? 's-success' : 's-danger'">
                {{ envelope.available >= 0 ? 'resta' : 'faltam' }} {{ fmt(Math.abs(envelope.available)) }}
              </span>

              <div class="budget_row_actions">
                <button type="button" class="btn-ghost" @click="editEnvelope(envelope.id)">Editar</button>
                <button type="button" class="btn-danger" @click="store.removeEnvelope(envelope.id)">Excluir</button>
              </div>
            </div>
          </div>

          <div v-if="envelopeRows.length === 0" class="budget_empty soft-muted-strong">
            Nenhum envelope ativo ainda.
          </div>
        </div>
      </article>

      <article class="budget_panel card">
        <div class="budget_panel_header">
          <div>
            <h2 class="budget_panel_title">Sobra do mes passado</h2>
            <p class="budget_panel_text s-muted">Se sobrou caixa no ciclo anterior, o app sugere um destino inicial.</p>
          </div>
        </div>

        <div v-if="previousMonth" class="budget_leftover">
          <div class="budget_leftover_card" :class="previousMonth.balance >= 0 ? 'soft-success' : 'soft-danger'">
            <span class="budget_leftover_label s-faint">{{ previousMonth.fullLabel }}</span>
            <strong class="budget_leftover_value s-text">{{ fmtSigned(previousMonth.balance) }}</strong>
            <span class="budget_leftover_meta s-muted">{{ leftoverSuggestion.message }}</span>
          </div>

          <div v-if="leftoverSuggestion.goalAmount > 0" class="budget_leftover_split soft-accent-subtle">
            <span class="budget_leftover_split_label s-faint">Metas</span>
            <strong class="budget_leftover_split_value s-text">{{ fmt(leftoverSuggestion.goalAmount) }}</strong>
            <span class="budget_leftover_split_meta s-muted">{{ leftoverGoalTarget?.name || 'Meta principal' }}</span>
          </div>

          <div v-if="leftoverSuggestion.wishlistAmount > 0" class="budget_leftover_split soft-warning">
            <span class="budget_leftover_split_label s-faint">Wishlist</span>
            <strong class="budget_leftover_split_value s-text">{{ fmt(leftoverSuggestion.wishlistAmount) }}</strong>
            <span class="budget_leftover_split_meta s-muted">{{ leftoverWishlistTarget?.name || 'Wishlist ativa' }}</span>
          </div>

          <div class="budget_leftover_actions">
            <button
              v-if="canAutoAllocateLeftover"
              type="button"
              class="btn-primary"
              @click="autoAllocateLeftoverToGoals"
            >
              Distribuir nas metas
            </button>
            <NuxtLink to="/goals" class="btn-ghost">Abrir metas</NuxtLink>
            <NuxtLink to="/wishlist" class="btn-ghost">Abrir wishlist</NuxtLink>
          </div>

          <div v-if="leftoverAutoAllocation?.items.length" class="budget_leftover_result soft-success">
            <span class="budget_leftover_result_label s-faint">Distribuicao aplicada</span>
            <strong class="budget_leftover_result_value s-text">{{ fmt(leftoverAutoAllocation.totalAllocated) }}</strong>

            <div class="budget_leftover_result_list">
              <div
                v-for="allocation in leftoverAutoAllocation.items"
                :key="allocation.goalId"
                class="budget_leftover_result_item surface-panel"
              >
                <span class="budget_leftover_result_item_name s-text">{{ allocation.goalName }}</span>
                <strong class="budget_leftover_result_item_value s-success">{{ fmt(allocation.amount) }}</strong>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="budget_empty soft-muted-strong">
          Ainda nao existe mes anterior suficiente para sugerir redistribuicao.
        </div>
      </article>

      <article class="budget_panel card">
        <div class="budget_panel_header">
          <div>
            <h2 class="budget_panel_title">Reserva de emergencia</h2>
            <p class="budget_panel_text s-muted">Cobertura estimada a partir da media de gastos e do valor guardado hoje.</p>
          </div>
        </div>

        <div class="budget_reserve">
          <div class="budget_reserve_kpi" :class="reserveToneClass(emergencyReserve.tone)">
            <span class="budget_reserve_label s-faint">Cobertura</span>
            <strong class="budget_reserve_value s-text">
              {{ emergencyReserve.monthsCovered.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) }} meses
            </strong>
            <span class="budget_reserve_meta s-muted">Guardado hoje {{ fmt(emergencyReserve.reserveAmount) }}</span>
          </div>

          <div class="budget_reserve_list">
            <div class="budget_reserve_item surface-panel">
              <span class="budget_reserve_item_label s-faint">Media mensal</span>
              <strong class="budget_reserve_item_value s-text">{{ fmt(emergencyReserve.monthlyBase) }}</strong>
            </div>
            <div class="budget_reserve_item surface-panel">
              <span class="budget_reserve_item_label s-faint">Meta de 6 meses</span>
              <strong class="budget_reserve_item_value s-text">{{ fmt(emergencyReserve.targetAmount) }}</strong>
            </div>
            <div class="budget_reserve_item surface-panel">
              <span class="budget_reserve_item_label s-faint">Gap restante</span>
              <strong class="budget_reserve_item_value s-text">{{ fmt(emergencyReserve.gapAmount) }}</strong>
            </div>
          </div>
        </div>
      </article>

      <article class="budget_panel budget_panel--wide card">
        <div class="budget_panel_header">
          <div>
            <h2 class="budget_panel_title">Sugestoes do proximo ciclo</h2>
            <p class="budget_panel_text s-muted">Ao criar {{ nextCycleMonthLabel }}, estes variaveis entram como sugestao historica.</p>
          </div>

          <button type="button" class="btn-primary" @click="openNextCycleMonth">
            {{ nextCycleExists ? 'Abrir mes' : 'Criar mes com sugestoes' }}
          </button>
        </div>

        <div v-if="nextCycleSuggestions.length > 0" class="budget_next_cycle_list">
          <div v-for="suggestion in nextCycleSuggestions" :key="suggestion.name" class="budget_next_cycle_item surface-panel">
            <div>
              <p class="budget_next_cycle_title s-text">{{ suggestion.name }}</p>
              <p class="budget_next_cycle_meta s-faint">
                {{ suggestion.occurrences }} meses · media {{ fmt(suggestion.averageAmount) }}
              </p>
            </div>

            <strong class="budget_next_cycle_value s-accent">{{ fmt(suggestion.suggestedAmount) }}</strong>
          </div>
        </div>

        <div v-else class="budget_empty soft-muted-strong">
          Ainda nao existe recorrencia suficiente para sugerir variaveis do proximo ciclo.
        </div>
      </article>
    </section>
  </div>
</template>

<style scoped lang="scss">
.budget_header,
.budget_form_card,
.budget_chart_card,
.budget_panel,
.budget_stat {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.budget_header {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(18rem, 0.9fr);
  gap: 1.2rem;
}

.budget_header_eyebrow {
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.budget_header_title {
  font-size: clamp(1.8rem, 2.6vw, 2.35rem);
  font-weight: 800;
  line-height: 1.05;
  color: var(--color-text);
}

.budget_header_controls {
  display: grid;
  gap: 0.85rem;
}

.budget_header_field,
.budget_field {
  display: grid;
  gap: 0.4rem;
}

.budget_header_reference,
.budget_row_velocity,
.budget_leftover_card,
.budget_leftover_split,
.budget_leftover_result,
.budget_reserve_kpi,
.budget_reserve_item {
  display: grid;
  gap: 0.18rem;
  padding: 0.9rem 1rem;
  border-radius: 1rem;
}

.budget_stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.9rem;
}

.budget_forms,
.budget_chart_grid,
.budget_panel_grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.budget_chart_card--wide,
.budget_panel--wide {
  grid-column: 1 / -1;
}

.budget_panel_header,
.budget_chart_header,
.budget_row_main,
.budget_row_secondary,
.budget_envelope_main,
.budget_envelope_footer {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.budget_form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
}

.budget_field--wide {
  grid-column: 1 / -1;
}

.budget_form_actions,
.budget_row_actions,
.budget_leftover_actions {
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.budget_chart_canvas {
  min-height: 320px;
}

.budget_chart_canvas--medium {
  min-height: 280px;
}

.budget_row_list,
.budget_envelope_list,
.budget_next_cycle_list,
.budget_leftover,
.budget_leftover_result_list,
.budget_reserve {
  display: grid;
  gap: 0.75rem;
}

.budget_row,
.budget_envelope,
.budget_leftover_result_item,
.budget_next_cycle_item {
  display: grid;
  gap: 0.7rem;
  padding: 0.95rem 1rem;
  border-radius: 1rem;
}

.budget_row_values,
.budget_envelope_values {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  text-align: right;
}

.budget_empty {
  padding: 1rem;
  border-radius: 1rem;
  font-size: 0.9rem;
}

.budget_reserve_list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
}

.input--compact {
  min-width: 10rem;
}

@media (max-width: 1180px) {
  .budget_header,
  .budget_stats,
  .budget_forms,
  .budget_chart_grid,
  .budget_panel_grid {
    grid-template-columns: 1fr;
  }

  .budget_chart_card--wide,
  .budget_panel--wide {
    grid-column: auto;
  }
}

@media (max-width: 767px) {
  .budget_form,
  .budget_reserve_list {
    grid-template-columns: 1fr;
  }

  .budget_panel_header,
  .budget_chart_header,
  .budget_row_main,
  .budget_row_secondary,
  .budget_envelope_main,
  .budget_envelope_footer {
    flex-direction: column;
    align-items: stretch;
  }

  .budget_row_values,
  .budget_envelope_values {
    align-items: flex-start;
    text-align: left;
  }
}
</style>
