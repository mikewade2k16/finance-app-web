<script setup lang="ts">
import GroupedBarChart from '~/components/charts/GroupedBarChart.vue'
import HorizontalValueChart from '~/components/charts/HorizontalValueChart.vue'
import LineTrendChart from '~/components/charts/LineTrendChart.vue'
import {
  simulateDebtPayoff,
  simulateDebtStrategy,
  type DebtStrategy,
} from '~/composables/useDebtPlanner'
import { getLoanInstallmentSnapshot, isLoanTemplate, type FixedTemplate } from '~/stores/finance'
import { useFinanceStore } from '~/stores/finance'

interface DebtDashboardLoan {
  id: string
  name: string
  lenderLabel: string
  monthlyPayment: number
  remainingBalance: number
  monthlyInterestRate: number
  totalInstallments: number
  currentInstallment: number
  remainingInstallments: number
  dueDay?: number
  beneficiary?: string
  payoffMonths: number
  payoffMonthLabel: string
}

const store = useFinanceStore()

if (import.meta.client) {
  store.loadFromStorage()
}

const now = new Date()
const currentYear = now.getFullYear()
const currentMonth = now.getMonth() + 1

const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const MONTH_NAMES_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const LOAN_COLOR_VARS = ['--color-loans', '--color-accent', '--color-cards', '--color-fixed', '--color-success', '--color-warning']
const STRATEGY_META: Record<DebtStrategy, { label: string; colorVar: string }> = {
  minimum: { label: 'Minimo', colorVar: '--color-text-muted' },
  snowball: { label: 'Snowball', colorVar: '--color-warning' },
  avalanche: { label: 'Avalanche', colorVar: '--color-accent' },
}

const selectedLoanId = ref('')
const selectedStrategy = ref<'snowball' | 'avalanche'>('avalanche')
const selectedLoanExtraMonthly = ref(300)
const selectedLoanLumpSum = ref(1000)
const portfolioExtraMonthly = ref(350)

function mkKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

function shiftMonth(year: number, month: number, offset: number) {
  const date = new Date(year, month - 1 + offset, 1, 12)
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
  }
}

function monthLabel(year: number, month: number) {
  return `${MONTH_NAMES[month - 1]} ${year}`
}

function monthShortLabel(year: number, month: number) {
  return `${MONTH_NAMES_SHORT[month - 1]}/${String(year).slice(-2)}`
}

function money(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function signedMoney(value: number) {
  return `${value >= 0 ? '+' : ''}${money(value)}`
}

function percent(value: number | null, digits = 1) {
  if (value == null || Number.isNaN(value)) return '—'
  return `${value.toLocaleString('pt-BR', {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  })}%`
}

function riskToneClass(value: number | null, warningAt: number, dangerAt: number) {
  if (value == null) return 'soft-warning'
  if (value >= dangerAt) return 'soft-danger'
  if (value >= warningAt) return 'soft-warning'
  return 'soft-success'
}

function coverageToneClass(value: number | null) {
  if (value == null) return 'soft-warning'
  if (value >= 100) return 'soft-success'
  if (value >= 60) return 'soft-warning'
  return 'soft-danger'
}

function lenderLabel(template: FixedTemplate) {
  if (template.lenderType === 'card') {
    return store.cardLabel(template.lenderCardId || '') || 'Cartao'
  }

  if (template.lenderName?.trim()) {
    return template.lenderName.trim()
  }

  return template.beneficiary || 'Credor'
}

function buildPayoffSeries(openingBalance: number, balances: number[], maxIndex: number) {
  const points = [openingBalance, ...balances]
  const result: number[] = []

  for (let index = 0; index <= maxIndex; index += 1) {
    result.push(points[index] ?? 0)
  }

  return result
}

function buildStrategySeries(
  timeline: Array<{ monthIndex: number; totalBalance: number; balances: Record<string, number> }>,
  maxIndex: number,
  loanId?: string,
) {
  const lookup = new Map(timeline.map(point => [point.monthIndex, point]))
  const result: number[] = []
  let lastValue = loanId
    ? timeline[0]?.balances[loanId] ?? 0
    : timeline[0]?.totalBalance ?? 0

  for (let index = 0; index <= maxIndex; index += 1) {
    const point = lookup.get(index)
    if (point) {
      lastValue = loanId ? point.balances[loanId] ?? 0 : point.totalBalance
    }
    result.push(lastValue)
  }

  return result
}

const calendarKey = computed(() => mkKey(currentYear, currentMonth))
const logicalCurrentMonth = computed(() => {
  const calendarMonth = store.months[calendarKey.value]

  if (calendarMonth?.finalized) {
    return shiftMonth(currentYear, currentMonth, 1)
  }

  return { year: currentYear, month: currentMonth }
})

const referenceKey = computed(() => mkKey(logicalCurrentMonth.value.year, logicalCurrentMonth.value.month))
const referenceLabel = computed(() => monthLabel(logicalCurrentMonth.value.year, logicalCurrentMonth.value.month))

const activeLoans = computed<DebtDashboardLoan[]>(() =>
  store.templates
    .filter(template => isLoanTemplate(template) && template.active)
    .map((template) => {
      const snapshot = getLoanInstallmentSnapshot(
        template,
        logicalCurrentMonth.value.year,
        logicalCurrentMonth.value.month,
      )

      if (!snapshot || snapshot.status !== 'active') return null

      const remainingInstallments = Math.max(snapshot.installmentTotal - snapshot.installmentCurrent + 1, 0)
      const remainingBalance = Math.max(
        template.remainingBalance ?? template.amount * remainingInstallments,
        0,
      )
      const payoff = simulateDebtPayoff({
        id: template.id,
        name: template.name,
        lenderLabel: lenderLabel(template),
        monthlyPayment: template.amount,
        remainingBalance,
        monthlyInterestRate: template.monthlyInterestRate ?? 0,
      })
      const payoffDate = shiftMonth(
        logicalCurrentMonth.value.year,
        logicalCurrentMonth.value.month,
        Math.max(payoff.months - 1, 0),
      )

      return {
        id: template.id,
        name: template.name,
        lenderLabel: lenderLabel(template),
        monthlyPayment: template.amount,
        remainingBalance,
        monthlyInterestRate: template.monthlyInterestRate ?? 0,
        totalInstallments: snapshot.installmentTotal,
        currentInstallment: snapshot.installmentCurrent,
        remainingInstallments,
        dueDay: template.dueDay,
        beneficiary: template.beneficiary,
        payoffMonths: payoff.months,
        payoffMonthLabel: payoff.months > 0 ? monthLabel(payoffDate.year, payoffDate.month) : 'Quitado',
      }
    })
    .filter((loan): loan is DebtDashboardLoan => !!loan),
)

watch(activeLoans, (loans) => {
  if (!loans.length) {
    selectedLoanId.value = ''
    return
  }

  if (!loans.some(loan => loan.id === selectedLoanId.value)) {
    selectedLoanId.value = loans[0]!.id
  }
}, { immediate: true })

const selectedLoan = computed(() =>
  activeLoans.value.find(loan => loan.id === selectedLoanId.value) || null,
)

const totalDebtBalance = computed(() =>
  activeLoans.value.reduce((sum, loan) => sum + loan.remainingBalance, 0),
)

const totalDebtPayment = computed(() =>
  activeLoans.value.reduce((sum, loan) => sum + loan.monthlyPayment, 0),
)

const referenceIncome = computed(() => store.monthTotalIncome(referenceKey.value))
const debtToIncomeRatio = computed(() => {
  if (referenceIncome.value <= 0) return null
  return (totalDebtPayment.value / referenceIncome.value) * 100
})

const savingsCurrentAmount = computed(() =>
  store.savingsGoals.reduce((sum, goal) => sum + goal.currentAmount, 0),
)

const savingsTargetAmount = computed(() =>
  store.savingsGoals.reduce((sum, goal) => sum + goal.targetAmount, 0),
)

const debtCoverageRatio = computed(() => {
  if (totalDebtBalance.value <= 0) return null
  return (savingsCurrentAmount.value / totalDebtBalance.value) * 100
})

const debtVsPatrimonyGap = computed(() =>
  savingsCurrentAmount.value - totalDebtBalance.value,
)

const averageInterestRate = computed(() => {
  if (!activeLoans.value.length || totalDebtBalance.value <= 0) return 0

  const weighted = activeLoans.value.reduce((sum, loan) => (
    sum + (loan.monthlyInterestRate * loan.remainingBalance)
  ), 0)

  return weighted / totalDebtBalance.value
})

const baselineLoanSimulations = computed(() =>
  Object.fromEntries(activeLoans.value.map((loan) => [
    loan.id,
    simulateDebtPayoff(loan),
  ])),
)

const minimumStrategy = computed(() =>
  simulateDebtStrategy(activeLoans.value, { strategy: 'minimum' }),
)

const snowballStrategy = computed(() =>
  simulateDebtStrategy(activeLoans.value, {
    strategy: 'snowball',
    extraMonthly: portfolioExtraMonthly.value,
  }),
)

const avalancheStrategy = computed(() =>
  simulateDebtStrategy(activeLoans.value, {
    strategy: 'avalanche',
    extraMonthly: portfolioExtraMonthly.value,
  }),
)

const strategyResultMap = computed(() => ({
  minimum: minimumStrategy.value,
  snowball: snowballStrategy.value,
  avalanche: avalancheStrategy.value,
}))

const recommendedStrategy = computed<'snowball' | 'avalanche'>(() =>
  avalancheStrategy.value.totalInterest <= snowballStrategy.value.totalInterest
    ? 'avalanche'
    : 'snowball',
)

const selectedStrategyResult = computed(() =>
  strategyResultMap.value[selectedStrategy.value],
)

const selectedStrategyOrder = computed(() =>
  selectedStrategyResult.value.payoffOrder
    .map(id => activeLoans.value.find(loan => loan.id === id))
    .filter((loan): loan is DebtDashboardLoan => !!loan),
)

const nextPayoffLoan = computed(() => {
  const loans = activeLoans.value
    .map((loan) => ({
      loan,
      months: baselineLoanSimulations.value[loan.id]?.months ?? 0,
    }))
    .filter(item => item.months > 0)
    .sort((left, right) => left.months - right.months)

  return loans[0]?.loan || null
})

const longestDebtLoan = computed(() => {
  const loans = activeLoans.value
    .map((loan) => ({
      loan,
      months: baselineLoanSimulations.value[loan.id]?.months ?? 0,
    }))
    .sort((left, right) => right.months - left.months)

  return loans[0]?.loan || null
})

const selectedLoanScenario = computed(() => {
  if (!selectedLoan.value) return null

  return simulateDebtPayoff(selectedLoan.value, {
    extraMonthly: selectedLoanExtraMonthly.value,
    lumpSum: selectedLoanLumpSum.value,
  })
})

const selectedLoanBaseline = computed(() => {
  if (!selectedLoan.value) return null
  return baselineLoanSimulations.value[selectedLoan.value.id] || null
})

const selectedLoanMonthsSaved = computed(() => {
  if (!selectedLoanBaseline.value || !selectedLoanScenario.value) return 0
  return Math.max(selectedLoanBaseline.value.months - selectedLoanScenario.value.months, 0)
})

const selectedLoanInterestSaved = computed(() => {
  if (!selectedLoanBaseline.value || !selectedLoanScenario.value) return 0
  return Math.max(selectedLoanBaseline.value.totalInterest - selectedLoanScenario.value.totalInterest, 0)
})

const debtBalanceChartItems = computed(() =>
  activeLoans.value.map((loan, index) => ({
    label: loan.name,
    value: loan.remainingBalance,
    colorVar: LOAN_COLOR_VARS[index % LOAN_COLOR_VARS.length] || '--color-loans',
  })),
)

const debtVsGoalsLabels = ['Atual']
const debtVsGoalsDatasets = computed(() => [
  {
    label: 'Dividas',
    values: [totalDebtBalance.value],
    colorVar: '--color-loans',
  },
  {
    label: 'Patrimonio em metas',
    values: [savingsCurrentAmount.value],
    colorVar: '--color-success',
  },
  {
    label: 'Alvo total das metas',
    values: [savingsTargetAmount.value],
    colorVar: '--color-accent',
  },
])

const perLoanTimelineChart = computed(() => {
  const entries = activeLoans.value.map((loan) => ({
    loan,
    simulation: baselineLoanSimulations.value[loan.id],
  }))
  const maxMonths = entries.reduce((highest, entry) => (
    Math.max(highest, entry.simulation?.months ?? 0)
  ), 0)
  const labels = Array.from({ length: maxMonths + 1 }, (_, index) => {
    const point = shiftMonth(logicalCurrentMonth.value.year, logicalCurrentMonth.value.month, index)
    return monthShortLabel(point.year, point.month)
  })

  return {
    labels,
    datasets: entries.map((entry, index) => ({
      label: entry.loan.name,
      values: buildPayoffSeries(
        entry.loan.remainingBalance,
        entry.simulation?.schedule.map(point => point.balance) || [],
        maxMonths,
      ),
      colorVar: LOAN_COLOR_VARS[index % LOAN_COLOR_VARS.length] || '--color-loans',
      tension: 0.28,
      pointRadius: 2,
    })),
  }
})

const strategyProjectionChart = computed(() => {
  const maxMonths = Math.max(
    minimumStrategy.value.months,
    snowballStrategy.value.months,
    avalancheStrategy.value.months,
  )
  const labels = Array.from({ length: maxMonths + 1 }, (_, index) => {
    const point = shiftMonth(logicalCurrentMonth.value.year, logicalCurrentMonth.value.month, index)
    return monthShortLabel(point.year, point.month)
  })

  return {
    labels,
    datasets: [
      {
        label: STRATEGY_META.minimum.label,
        values: buildStrategySeries(minimumStrategy.value.timeline, maxMonths),
        colorVar: STRATEGY_META.minimum.colorVar,
        dashed: true,
        pointRadius: 2,
      },
      {
        label: STRATEGY_META.snowball.label,
        values: buildStrategySeries(snowballStrategy.value.timeline, maxMonths),
        colorVar: STRATEGY_META.snowball.colorVar,
        pointRadius: 2,
      },
      {
        label: STRATEGY_META.avalanche.label,
        values: buildStrategySeries(avalancheStrategy.value.timeline, maxMonths),
        colorVar: STRATEGY_META.avalanche.colorVar,
        pointRadius: 2,
      },
    ],
  }
})

const selectedLoanChart = computed(() => {
  if (!selectedLoan.value || !selectedLoanBaseline.value || !selectedLoanScenario.value) {
    return { labels: [] as string[], datasets: [] as Array<{ label: string; values: number[]; colorVar: string; dashed?: boolean }> }
  }

  const maxMonths = Math.max(selectedLoanBaseline.value.months, selectedLoanScenario.value.months)
  const labels = Array.from({ length: maxMonths + 1 }, (_, index) => {
    const point = shiftMonth(logicalCurrentMonth.value.year, logicalCurrentMonth.value.month, index)
    return monthShortLabel(point.year, point.month)
  })

  return {
    labels,
    datasets: [
      {
        label: 'Plano atual',
        values: buildPayoffSeries(
          selectedLoan.value.remainingBalance,
          selectedLoanBaseline.value.schedule.map(point => point.balance),
          maxMonths,
        ),
        colorVar: '--color-text-muted',
        dashed: true,
      },
      {
        label: 'Com antecipacao',
        values: buildPayoffSeries(
          selectedLoan.value.remainingBalance,
          selectedLoanScenario.value.schedule.map(point => point.balance),
          maxMonths,
        ),
        colorVar: '--color-accent',
      },
    ],
  }
})

const strategyMonthsChartLabels = ['Quitacao total']
const strategyMonthsChartDatasets = computed(() => [
  {
    label: STRATEGY_META.minimum.label,
    values: [minimumStrategy.value.months],
    colorVar: STRATEGY_META.minimum.colorVar,
  },
  {
    label: STRATEGY_META.snowball.label,
    values: [snowballStrategy.value.months],
    colorVar: STRATEGY_META.snowball.colorVar,
  },
  {
    label: STRATEGY_META.avalanche.label,
    values: [avalancheStrategy.value.months],
    colorVar: STRATEGY_META.avalanche.colorVar,
  },
])

const strategyInterestChartLabels = ['Juros totais']
const strategyInterestChartDatasets = computed(() => [
  {
    label: STRATEGY_META.minimum.label,
    values: [minimumStrategy.value.totalInterest],
    colorVar: STRATEGY_META.minimum.colorVar,
  },
  {
    label: STRATEGY_META.snowball.label,
    values: [snowballStrategy.value.totalInterest],
    colorVar: STRATEGY_META.snowball.colorVar,
  },
  {
    label: STRATEGY_META.avalanche.label,
    values: [avalancheStrategy.value.totalInterest],
    colorVar: STRATEGY_META.avalanche.colorVar,
  },
])

const strategySavingsVsMinimum = computed(() => {
  const current = selectedStrategyResult.value
  return {
    months: Math.max(minimumStrategy.value.months - current.months, 0),
    interest: Math.max(minimumStrategy.value.totalInterest - current.totalInterest, 0),
  }
})

const healthMessage = computed(() => {
  if (debtToIncomeRatio.value == null) {
    return 'Sem renda suficiente cadastrada para aplicar a regra de 30%.'
  }

  if (debtToIncomeRatio.value > 30) {
    return 'Dividas acima de 30% da renda mensal. Vale reduzir parcelas ou antecipar uma quitacao.'
  }

  if (debtToIncomeRatio.value > 20) {
    return 'Comprometimento ainda controlado, mas ja pede atencao no proximo ciclo.'
  }

  return 'Comprometimento mensal dentro da faixa saudavel para a regra de 30%.'
})
</script>

<template>
  <div class="debts space-y-6">
    <header class="debts_header card">
      <div class="debts_intro">
        <div class="debts_eyebrow s-accent">Fase 13</div>
        <h1 class="debts_title">Gestao de dividas</h1>
        <p class="debts_description s-muted">
          Timeline de quitacao, simuladores de antecipacao e comparativo de estrategias para a carteira ativa.
        </p>
      </div>

      <div class="debts_reference">
        <div class="debts_reference_card soft-accent-subtle">
          <span class="debts_reference_label s-faint">Mes de referencia</span>
          <strong class="debts_reference_value s-text">{{ referenceLabel }}</strong>
          <span class="debts_reference_hint s-faint">Mes atual logico do app</span>
        </div>
        <div class="debts_reference_card surface-panel">
          <span class="debts_reference_label s-faint">Renda base do mes</span>
          <strong class="debts_reference_value s-text">{{ money(referenceIncome) }}</strong>
          <span class="debts_reference_hint s-faint">Entradas fixas + variaveis do periodo</span>
        </div>
      </div>
    </header>

    <div v-if="!activeLoans.length" class="debts_empty card">
      <h2 class="debts_empty_title">Nenhuma divida ativa neste ciclo</h2>
      <p class="debts_empty_text s-muted">
        Cadastre ou reative um emprestimo em <strong class="s-text">Fixos</strong> para liberar timeline, simuladores e alertas desta fase.
      </p>
      <NuxtLink to="/settings" class="btn-primary debts_empty_button">Abrir Fixos</NuxtLink>
    </div>

    <template v-else>
      <section class="debts_stats">
        <article class="debts_stat card">
          <span class="debts_stat_label s-faint">Divida restante</span>
          <strong class="debts_stat_value s-text">{{ money(totalDebtBalance) }}</strong>
          <span class="debts_stat_meta s-muted">{{ activeLoans.length }} dividas ativas</span>
        </article>

        <article class="debts_stat card">
          <span class="debts_stat_label s-faint">Parcela mensal</span>
          <strong class="debts_stat_value s-text">{{ money(totalDebtPayment) }}</strong>
          <span class="debts_stat_meta s-muted">Compromisso total do ciclo</span>
        </article>

        <article class="debts_stat card" :class="riskToneClass(debtToIncomeRatio, 20, 30)">
          <span class="debts_stat_label s-faint">Regra dos 30%</span>
          <strong class="debts_stat_value s-text">{{ percent(debtToIncomeRatio) }}</strong>
          <span class="debts_stat_meta s-muted">{{ healthMessage }}</span>
        </article>

        <article class="debts_stat card" :class="coverageToneClass(debtCoverageRatio)">
          <span class="debts_stat_label s-faint">Metas vs dividas</span>
          <strong class="debts_stat_value s-text">{{ signedMoney(debtVsPatrimonyGap) }}</strong>
          <span class="debts_stat_meta s-muted">Patrimonio atual: {{ money(savingsCurrentAmount) }}</span>
        </article>

        <article class="debts_stat card">
          <span class="debts_stat_label s-faint">Juros medio</span>
          <strong class="debts_stat_value s-text">{{ percent(averageInterestRate) }}</strong>
          <span class="debts_stat_meta s-muted">Media ponderada pelo saldo</span>
        </article>
      </section>

      <section class="debts_controls">
        <article class="debts_panel card">
          <div class="debts_panel_header">
            <div>
              <h2 class="debts_panel_title">Simulador de antecipacao</h2>
              <p class="debts_panel_text s-muted">Escolha uma divida e teste pagamento extra imediato ou recorrente.</p>
            </div>
          </div>

          <div class="debts_form">
            <label class="debts_field">
              <span class="label">Divida</span>
              <select v-model="selectedLoanId" class="input">
                <option v-for="loan in activeLoans" :key="loan.id" :value="loan.id">
                  {{ loan.name }} • {{ loan.lenderLabel }}
                </option>
              </select>
            </label>

            <label class="debts_field">
              <span class="label">Extra por mes (R$)</span>
              <input v-model="selectedLoanExtraMonthly" class="input" type="number" min="0" step="50" />
            </label>

            <label class="debts_field">
              <span class="label">Antecipacao hoje (R$)</span>
              <input v-model="selectedLoanLumpSum" class="input" type="number" min="0" step="50" />
            </label>
          </div>

          <div v-if="selectedLoan && selectedLoanBaseline && selectedLoanScenario" class="debts_simulator_summary">
            <div class="debts_kpi soft-accent-subtle">
              <span class="debts_kpi_label s-faint">Prazo atual</span>
              <strong class="debts_kpi_value s-text">{{ selectedLoanBaseline.months }} meses</strong>
            </div>
            <div class="debts_kpi soft-success">
              <span class="debts_kpi_label s-faint">Prazo com plano</span>
              <strong class="debts_kpi_value s-text">{{ selectedLoanScenario.months }} meses</strong>
            </div>
            <div class="debts_kpi soft-warning">
              <span class="debts_kpi_label s-faint">Meses antecipados</span>
              <strong class="debts_kpi_value s-text">{{ selectedLoanMonthsSaved }}</strong>
            </div>
            <div class="debts_kpi soft-success">
              <span class="debts_kpi_label s-faint">Juros economizados</span>
              <strong class="debts_kpi_value s-text">{{ money(selectedLoanInterestSaved) }}</strong>
            </div>
          </div>
        </article>

        <article class="debts_panel card">
          <div class="debts_panel_header">
            <div>
              <h2 class="debts_panel_title">Snowball vs avalanche</h2>
              <p class="debts_panel_text s-muted">Compare ordem de quitacao e impacto em prazo e juros da carteira.</p>
            </div>
          </div>

          <div class="debts_form debts_form--compact">
            <label class="debts_field">
              <span class="label">Extra mensal da carteira (R$)</span>
              <input v-model="portfolioExtraMonthly" class="input" type="number" min="0" step="50" />
            </label>
          </div>

          <div class="debts_strategy_toggle">
            <button
              type="button"
              class="debts_strategy_button"
              :class="{ 'debts_strategy_button--active': selectedStrategy === 'snowball' }"
              @click="selectedStrategy = 'snowball'"
            >
              Snowball
            </button>
            <button
              type="button"
              class="debts_strategy_button"
              :class="{ 'debts_strategy_button--active': selectedStrategy === 'avalanche' }"
              @click="selectedStrategy = 'avalanche'"
            >
              Avalanche
            </button>
          </div>

          <div class="debts_simulator_summary">
            <div class="debts_kpi surface-panel">
              <span class="debts_kpi_label s-faint">Estratégia recomendada</span>
              <strong class="debts_kpi_value s-text">{{ STRATEGY_META[recommendedStrategy].label }}</strong>
            </div>
            <div class="debts_kpi soft-success">
              <span class="debts_kpi_label s-faint">Meses vs minimo</span>
              <strong class="debts_kpi_value s-text">{{ strategySavingsVsMinimum.months }}</strong>
            </div>
            <div class="debts_kpi soft-warning">
              <span class="debts_kpi_label s-faint">Juros poupados</span>
              <strong class="debts_kpi_value s-text">{{ money(strategySavingsVsMinimum.interest) }}</strong>
            </div>
            <div class="debts_kpi soft-accent-subtle">
              <span class="debts_kpi_label s-faint">Quitacao prevista</span>
              <strong class="debts_kpi_value s-text">{{ selectedStrategyResult.months }} meses</strong>
            </div>
          </div>
        </article>
      </section>

      <section class="debts_chart_grid">
        <article class="debts_chart_card card">
          <div class="debts_chart_header">
            <h2 class="debts_chart_title">Saldo devedor por divida</h2>
            <span class="debts_chart_meta s-faint">Quem mais pesa hoje</span>
          </div>
          <div class="debts_chart_canvas debts_chart_canvas--short">
            <HorizontalValueChart :items="debtBalanceChartItems" value-mode="currency" />
          </div>
        </article>

        <article class="debts_chart_card card">
          <div class="debts_chart_header">
            <h2 class="debts_chart_title">Dividas vs patrimonio em metas</h2>
            <span class="debts_chart_meta s-faint">Saldo atual e alvo acumulado</span>
          </div>
          <div class="debts_chart_canvas debts_chart_canvas--short">
            <GroupedBarChart
              :labels="debtVsGoalsLabels"
              :datasets="debtVsGoalsDatasets"
              value-mode="currency"
            />
          </div>
        </article>

        <article class="debts_chart_card debts_chart_card--wide card">
          <div class="debts_chart_header">
            <h2 class="debts_chart_title">Timeline visual de parcelas</h2>
            <span class="debts_chart_meta s-faint">Quando cada divida zera no plano atual</span>
          </div>
          <div class="debts_chart_canvas">
            <LineTrendChart
              :labels="perLoanTimelineChart.labels"
              :datasets="perLoanTimelineChart.datasets"
              value-mode="currency"
            />
          </div>
        </article>

        <article class="debts_chart_card debts_chart_card--wide card">
          <div class="debts_chart_header">
            <h2 class="debts_chart_title">Projecao total de quitacao</h2>
            <span class="debts_chart_meta s-faint">Minimo vs snowball vs avalanche</span>
          </div>
          <div class="debts_chart_canvas">
            <LineTrendChart
              :labels="strategyProjectionChart.labels"
              :datasets="strategyProjectionChart.datasets"
              value-mode="currency"
            />
          </div>
        </article>

        <article v-if="selectedLoan && selectedLoanChart.labels.length" class="debts_chart_card card">
          <div class="debts_chart_header">
            <h2 class="debts_chart_title">E se eu antecipar parcelas?</h2>
            <span class="debts_chart_meta s-faint">{{ selectedLoan.name }} • {{ selectedLoan.lenderLabel }}</span>
          </div>
          <div class="debts_chart_canvas debts_chart_canvas--medium">
            <LineTrendChart
              :labels="selectedLoanChart.labels"
              :datasets="selectedLoanChart.datasets"
              value-mode="currency"
            />
          </div>
        </article>

        <article class="debts_chart_card card">
          <div class="debts_chart_header">
            <h2 class="debts_chart_title">Prazo por estrategia</h2>
            <span class="debts_chart_meta s-faint">Meses ate zerar a carteira</span>
          </div>
          <div class="debts_chart_canvas debts_chart_canvas--medium">
            <GroupedBarChart
              :labels="strategyMonthsChartLabels"
              :datasets="strategyMonthsChartDatasets"
              value-mode="number"
            />
          </div>
        </article>

        <article class="debts_chart_card card">
          <div class="debts_chart_header">
            <h2 class="debts_chart_title">Juros totais por estrategia</h2>
            <span class="debts_chart_meta s-faint">Quanto sai do bolso ate quitar tudo</span>
          </div>
          <div class="debts_chart_canvas debts_chart_canvas--medium">
            <GroupedBarChart
              :labels="strategyInterestChartLabels"
              :datasets="strategyInterestChartDatasets"
              value-mode="currency"
            />
          </div>
        </article>
      </section>

      <section class="debts_lists">
        <article class="debts_list_card card">
          <div class="debts_chart_header">
            <h2 class="debts_chart_title">Resumo por divida</h2>
            <span class="debts_chart_meta s-faint">Timeline contractual e estimada</span>
          </div>

          <div class="debts_loan_list">
            <article
              v-for="loan in activeLoans"
              :key="loan.id"
              class="debts_loan_item surface-panel"
            >
              <div class="debts_loan_main">
                <div class="debts_loan_name_row">
                  <strong class="debts_loan_name s-text">{{ loan.name }}</strong>
                  <span class="debts_loan_tag soft-loans">parcela {{ loan.currentInstallment }}/{{ loan.totalInstallments }}</span>
                </div>
                <div class="debts_loan_meta s-muted">
                  <span>{{ loan.lenderLabel }}</span>
                  <span v-if="loan.dueDay">vence dia {{ loan.dueDay }}</span>
                  <span>{{ percent(loan.monthlyInterestRate) }} a.m.</span>
                </div>
              </div>

              <div class="debts_loan_values">
                <div>
                  <span class="debts_loan_value_label s-faint">Saldo</span>
                  <strong class="debts_loan_value s-text">{{ money(loan.remainingBalance) }}</strong>
                </div>
                <div>
                  <span class="debts_loan_value_label s-faint">Parcela</span>
                  <strong class="debts_loan_value s-text">{{ money(loan.monthlyPayment) }}</strong>
                </div>
                <div>
                  <span class="debts_loan_value_label s-faint">Quitacao</span>
                  <strong class="debts_loan_value s-text">{{ loan.payoffMonthLabel }}</strong>
                </div>
              </div>
            </article>
          </div>
        </article>

        <article class="debts_list_card card">
          <div class="debts_chart_header">
            <h2 class="debts_chart_title">Ordem sugerida</h2>
            <span class="debts_chart_meta s-faint">{{ STRATEGY_META[selectedStrategy].label }} com R$ {{ portfolioExtraMonthly }}/mes extra</span>
          </div>

          <div class="debts_order_list">
            <article
              v-for="(loan, index) in selectedStrategyOrder"
              :key="loan.id"
              class="debts_order_item surface-panel"
            >
              <div class="debts_order_rank soft-accent-subtle">
                {{ index + 1 }}
              </div>
              <div class="debts_order_content">
                <strong class="debts_order_name s-text">{{ loan.name }}</strong>
                <div class="debts_order_meta s-muted">
                  <span>{{ loan.lenderLabel }}</span>
                  <span>{{ money(loan.remainingBalance) }}</span>
                  <span>{{ percent(loan.monthlyInterestRate) }} a.m.</span>
                </div>
              </div>
            </article>
          </div>
        </article>

        <article class="debts_list_card card">
          <div class="debts_chart_header">
            <h2 class="debts_chart_title">Destaques</h2>
            <span class="debts_chart_meta s-faint">Pontos de acao imediata</span>
          </div>

          <div class="debts_highlights">
            <div class="debts_highlight soft-success">
              <span class="debts_highlight_label s-faint">Proxima quitacao</span>
              <strong class="debts_highlight_value s-text">
                {{ nextPayoffLoan ? `${nextPayoffLoan.name} • ${nextPayoffLoan.payoffMonthLabel}` : '—' }}
              </strong>
            </div>
            <div class="debts_highlight soft-warning">
              <span class="debts_highlight_label s-faint">Maior prazo</span>
              <strong class="debts_highlight_value s-text">
                {{ longestDebtLoan ? `${longestDebtLoan.name} • ${longestDebtLoan.payoffMonths} meses` : '—' }}
              </strong>
            </div>
            <div class="debts_highlight" :class="riskToneClass(debtToIncomeRatio, 20, 30)">
              <span class="debts_highlight_label s-faint">Saude financeira</span>
              <strong class="debts_highlight_value s-text">{{ healthMessage }}</strong>
            </div>
          </div>
        </article>
      </section>
    </template>
  </div>
</template>

<style scoped lang="scss">
.debts {
  display: flex;
  flex-direction: column;
}

.debts_header {
  display: flex;
  justify-content: space-between;
  gap: 1.5rem;
  align-items: flex-start;
}

.debts_intro {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  max-width: 42rem;
}

.debts_eyebrow {
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.debts_title {
  margin: 0;
  font-size: clamp(1.8rem, 3vw, 2.6rem);
  line-height: 1.05;
  color: var(--color-text);
}

.debts_description {
  margin: 0;
  line-height: 1.55;
}

.debts_reference {
  display: grid;
  grid-template-columns: repeat(2, minmax(12rem, 1fr));
  gap: 0.75rem;
  width: min(100%, 28rem);
}

.debts_reference_card,
.debts_kpi,
.debts_highlight {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.95rem 1rem;
  border-radius: var(--radius-md);
}

.debts_reference_value,
.debts_kpi_value,
.debts_highlight_value {
  font-size: 1rem;
}

.debts_stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 1rem;
}

.debts_stat {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.debts_stat_value {
  font-size: 1.3rem;
}

.debts_controls,
.debts_lists {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.debts_list_card:last-child {
  grid-column: 1 / -1;
}

.debts_panel,
.debts_list_card,
.debts_chart_card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.debts_panel_header,
.debts_chart_header {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  align-items: flex-start;
}

.debts_panel_title,
.debts_chart_title,
.debts_empty_title {
  margin: 0;
  font-size: 1.02rem;
  color: var(--color-text);
}

.debts_panel_text,
.debts_empty_text {
  margin: 0.25rem 0 0;
  line-height: 1.5;
}

.debts_form {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.9rem;
}

.debts_form--compact {
  grid-template-columns: minmax(0, 1fr);
}

.debts_field {
  display: flex;
  flex-direction: column;
}

.debts_simulator_summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}

.debts_strategy_toggle {
  display: flex;
  gap: 0.75rem;
}

.debts_strategy_button {
  flex: 1;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface-2);
  color: var(--color-text-muted);
  padding: 0.75rem 1rem;
  font-weight: 600;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

.debts_strategy_button--active {
  border-color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 12%, transparent);
  color: var(--color-accent);
}

.debts_chart_grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.debts_chart_card--wide {
  grid-column: 1 / -1;
}

.debts_chart_canvas {
  height: 320px;
}

.debts_chart_canvas--short {
  height: 260px;
}

.debts_chart_canvas--medium {
  height: 290px;
}

.debts_loan_list,
.debts_order_list,
.debts_highlights {
  display: grid;
  gap: 0.85rem;
}

.debts_loan_item,
.debts_order_item {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem;
  border-radius: var(--radius-md);
}

.debts_loan_main,
.debts_order_content {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.debts_loan_name_row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}

.debts_loan_tag {
  display: inline-flex;
  align-items: center;
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 600;
}

.debts_loan_meta,
.debts_order_meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  font-size: 0.84rem;
}

.debts_loan_values {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, auto));
  gap: 1rem;
  align-items: center;
}

.debts_loan_value_label {
  display: block;
  margin-bottom: 0.2rem;
  font-size: 0.75rem;
}

.debts_order_item {
  align-items: center;
}

.debts_order_rank {
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 999px;
  display: grid;
  place-items: center;
  font-weight: 700;
  color: var(--color-text);
}

.debts_empty {
  align-items: flex-start;
}

.debts_empty_button {
  width: fit-content;
}

@media (max-width: 1200px) {
  .debts_stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .debts_controls,
  .debts_lists {
    grid-template-columns: 1fr;
  }

  .debts_list_card:last-child {
    grid-column: auto;
  }
}

@media (max-width: 960px) {
  .debts_header {
    flex-direction: column;
  }

  .debts_reference,
  .debts_stats,
  .debts_form,
  .debts_simulator_summary,
  .debts_chart_grid {
    grid-template-columns: 1fr;
  }

  .debts_chart_card--wide {
    grid-column: auto;
  }

  .debts_loan_item {
    flex-direction: column;
  }

  .debts_loan_values {
    grid-template-columns: 1fr;
  }
}
</style>
