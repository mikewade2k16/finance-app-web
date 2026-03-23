<script setup lang="ts">
import GroupedBarChart from '~/components/charts/GroupedBarChart.vue'
import HorizontalValueChart from '~/components/charts/HorizontalValueChart.vue'
import LineTrendChart from '~/components/charts/LineTrendChart.vue'
import type { FixedTemplate } from '~/stores/finance'
import { useFinanceStore } from '~/stores/finance'
import type { AchievementMonthInput, GuardrailUsage } from '~/composables/useAchievements'
import {
  buildMonthlyBadgeHistory,
  calculateBlueMonth,
  calculateEconomistBadge,
  calculateGoalBadge,
  calculateHealthScore,
  calculateOnTimeBadge,
  calculatePositiveStreak,
} from '~/composables/useAchievements'

type WindowOption = '6m' | '12m' | 'all'

interface AchievementMonthView extends AchievementMonthInput {
  shortLabel: string
  fullLabel: string
}

interface AchievementBadgeCard {
  id: string
  title: string
  summary: string
  detail: string
  active: boolean
  toneClass: string
  buttonLabel: string
  to: string
}

interface AchievementActionCard {
  title: string
  detail: string
  to: string
  buttonLabel: string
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
const WINDOW_LIMITS: Record<WindowOption, number> = {
  '6m': 6,
  '12m': 12,
  all: 0,
}

const selectedReferenceKey = ref('')
const selectedWindow = ref<WindowOption>('12m')

function mkKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

function nextMonth(year: number, month: number) {
  if (month === 12) return { year: year + 1, month: 1 }
  return { year, month: month + 1 }
}

function money(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function signedMoney(value: number) {
  return `${value >= 0 ? '+' : ''}${money(value)}`
}

function percent(value: number | null, digits = 1) {
  if (value == null || Number.isNaN(value)) return '--'
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: digits })}%`
}

function average(values: number[]) {
  if (!values.length) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function monthLabel(year: number, month: number) {
  return `${MONTH_NAMES[month - 1]} ${year}`
}

function monthShortLabel(year: number, month: number) {
  return `${MONTH_NAMES_SHORT[month - 1]}/${String(year).slice(-2)}`
}

function scoreToneClass(tone: 'success' | 'warning' | 'danger' | 'accent') {
  if (tone === 'success') return 'soft-success'
  if (tone === 'warning') return 'soft-warning'
  if (tone === 'danger') return 'soft-danger'
  return 'soft-accent-subtle'
}

function dueStatusLabel(status: 'late' | 'unpaid' | 'missing_date') {
  if (status === 'late') return 'Pago apos o vencimento'
  if (status === 'missing_date') return 'Pago sem data registrada'
  return 'Ainda nao pago'
}

function budgetToneClass(guardrail: GuardrailUsage) {
  if (guardrail.limit <= 0) return 'surface-panel'
  if (guardrail.current > guardrail.limit) return 'soft-danger'
  if (guardrail.current > (guardrail.limit * guardrail.warningAt / 100)) return 'soft-warning'
  return 'soft-success'
}

const actualMonths = computed<AchievementMonthView[]>(() =>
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
        totalIncome,
        totalSpent: summary.total,
        balance: totalIncome - summary.total,
        finalized: !!month.finalized,
        expenses: month.expenses,
      }
    }),
)

const calendarKey = computed(() => mkKey(currentYear, currentMonth))
const logicalCurrentMonth = computed(() => {
  const calendarData = store.months[calendarKey.value]
  if (!calendarData) return { year: currentYear, month: currentMonth }

  if (!calendarData.finalized) {
    return { year: currentYear, month: currentMonth }
  }

  const next = nextMonth(currentYear, currentMonth)
  const nextKey = mkKey(next.year, next.month)
  return store.months[nextKey]
    ? next
    : { year: currentYear, month: currentMonth }
})

const logicalCurrentKey = computed(() => mkKey(logicalCurrentMonth.value.year, logicalCurrentMonth.value.month))

watch(actualMonths, (months) => {
  if (!months.length) return
  if (months.some(month => month.key === selectedReferenceKey.value)) return

  selectedReferenceKey.value = months.find(month => month.key === logicalCurrentKey.value)?.key
    || months.at(-1)?.key
    || ''
}, { immediate: true })

const selectedReferenceMonth = computed(() =>
  actualMonths.value.find(month => month.key === selectedReferenceKey.value)
  || actualMonths.value.at(-1)
  || null,
)

const filteredMonths = computed(() => {
  if (!selectedReferenceMonth.value) return []

  const referenceIndex = actualMonths.value.findIndex(month => month.key === selectedReferenceMonth.value?.key)
  if (referenceIndex === -1) return []

  const base = actualMonths.value.slice(0, referenceIndex + 1)
  const limit = WINDOW_LIMITS[selectedWindow.value]
  return limit > 0 ? base.slice(-limit) : base
})

const activeLoanTemplates = computed<FixedTemplate[]>(() =>
  store.templates.filter(template =>
    template.category === 'loans'
    && (
      template.active
      || (template.remainingInstallments || 0) > 0
      || (template.remainingBalance || 0) > 0
    ),
  ),
)

const debtMonthlyPayment = computed(() => {
  if (selectedReferenceMonth.value) {
    return selectedReferenceMonth.value.expenses
      .filter(expense => expense.category === 'loans')
      .reduce((sum, expense) => sum + expense.amount, 0)
  }

  return activeLoanTemplates.value.reduce((sum, template) => sum + template.amount, 0)
})

const debtRemainingBalance = computed(() =>
  activeLoanTemplates.value.reduce((sum, template) => sum + (template.remainingBalance || 0), 0),
)

const blueMonth = computed(() => calculateBlueMonth(selectedReferenceMonth.value))
const currentStreak = computed(() => calculatePositiveStreak(actualMonths.value, selectedReferenceKey.value))
const economistBadge = computed(() => calculateEconomistBadge(actualMonths.value, selectedReferenceKey.value))
const goalBadge = computed(() => calculateGoalBadge(store.savingsGoals))
const onTimeBadge = computed(() => calculateOnTimeBadge(selectedReferenceMonth.value, store.templates, store.cards))
const healthScore = computed(() => calculateHealthScore({
  month: selectedReferenceMonth.value,
  goals: store.savingsGoals,
  budgets: store.categoryBudgets,
  limits: store.spendingLimits,
  debtMonthlyPayment: debtMonthlyPayment.value,
  debtRemainingBalance: debtRemainingBalance.value,
}))

const activeBadgesCount = computed(() => [
  blueMonth.value.active,
  currentStreak.value.active,
  economistBadge.value.active,
  goalBadge.value.active,
  onTimeBadge.value.active,
].filter(Boolean).length)

const blueMonthsInWindow = computed(() =>
  filteredMonths.value.filter(month => month.balance > 0).length,
)

const healthBreakdownItems = computed(() =>
  healthScore.value.breakdown.map(item => ({
    label: `${item.label} ${item.score}/${item.maxScore}`,
    value: item.score,
    colorVar: item.colorVar,
  })),
)

const historyLabels = computed(() => filteredMonths.value.map(month => month.shortLabel))
const rollingAverageSpend = computed(() =>
  filteredMonths.value.map((_, index) => {
    const history = filteredMonths.value.slice(Math.max(index - 3, 0), index)
    if (history.length < 3) return null
    return average(history.map(month => month.totalSpent))
  }),
)

const balanceTrendDatasets = computed(() => [
  {
    label: 'Saldo',
    values: filteredMonths.value.map(month => month.balance),
    colorVar: '--color-success',
    area: true,
  },
  {
    label: 'Gasto',
    values: filteredMonths.value.map(month => month.totalSpent),
    colorVar: '--color-danger',
  },
  {
    label: 'Media 3m de gasto',
    values: rollingAverageSpend.value,
    colorVar: '--color-warning',
    dashed: true,
  },
])

const badgeHistory = computed(() =>
  buildMonthlyBadgeHistory(filteredMonths.value, store.templates, store.cards)
    .map((entry, index) => ({
      ...entry,
      label: filteredMonths.value[index]?.shortLabel || entry.label,
    })),
)

const badgeHistoryDatasets = computed(() => [
  {
    label: 'Mes no azul',
    values: badgeHistory.value.map(entry => entry.blueMonth),
    colorVar: '--color-success',
    alpha: 0.78,
  },
  {
    label: 'Economista',
    values: badgeHistory.value.map(entry => entry.economist),
    colorVar: '--color-warning',
    alpha: 0.72,
  },
  {
    label: 'Tudo quitado',
    values: badgeHistory.value.map(entry => entry.onTime),
    colorVar: '--color-accent',
    alpha: 0.7,
  },
])

const badgeCards = computed<AchievementBadgeCard[]>(() => {
  const referenceRoute = selectedReferenceMonth.value
    ? `/month/${selectedReferenceMonth.value.year}/${selectedReferenceMonth.value.month}`
    : '/planning'

  const economistSummary = economistBadge.value.averageSpent == null
    ? 'Historico insuficiente para comparar'
    : economistBadge.value.active
      ? `${money(Math.abs(economistBadge.value.difference || 0))} abaixo da media`
      : `${money(Math.abs(economistBadge.value.difference || 0))} acima da media`

  const goalSummary = goalBadge.value.active
    ? `${goalBadge.value.completedCount} meta${goalBadge.value.completedCount > 1 ? 's' : ''} concluida${goalBadge.value.completedCount > 1 ? 's' : ''}`
    : goalBadge.value.nextGoal
      ? `Faltam ${money(goalBadge.value.nextGoalGap)} para ${goalBadge.value.nextGoal.name}`
      : 'Nenhuma meta cadastrada'

  const onTimeSummary = onTimeBadge.value.trackedCount
    ? `${onTimeBadge.value.paidOnTimeCount}/${onTimeBadge.value.trackedCount} contas dentro do vencimento`
    : 'Nenhuma conta com vencimento rastreavel neste mes'

  return [
    {
      id: 'blue',
      title: 'Mes no azul',
      summary: blueMonth.value.active ? `Saldo livre em ${signedMoney(blueMonth.value.balance)}` : `Saldo fechado em ${signedMoney(blueMonth.value.balance)}`,
      detail: 'Ativa quando a renda do mes supera o total gasto.',
      active: blueMonth.value.active,
      toneClass: blueMonth.value.active ? 'soft-success' : 'surface-panel',
      buttonLabel: 'Abrir mes',
      to: referenceRoute,
    },
    {
      id: 'streak',
      title: 'Streak',
      summary: currentStreak.value.count
        ? `${currentStreak.value.count} mes${currentStreak.value.count > 1 ? 'es' : ''} seguidos no azul`
        : 'Sem sequencia positiva no recorte atual',
      detail: 'Usa a sequencia continua de meses com saldo positivo ate o mes de referencia.',
      active: currentStreak.value.active,
      toneClass: currentStreak.value.active ? 'soft-success' : 'surface-panel',
      buttonLabel: 'Abrir planejamento',
      to: '/planning',
    },
    {
      id: 'economist',
      title: 'Economista',
      summary: economistSummary,
      detail: 'Compara o gasto do mes com a media dos 3 meses anteriores.',
      active: economistBadge.value.active,
      toneClass: economistBadge.value.active ? 'soft-warning' : 'surface-panel',
      buttonLabel: 'Abrir orcamento',
      to: '/budget',
    },
    {
      id: 'goal',
      title: 'Meta batida',
      summary: goalSummary,
      detail: 'Ativa quando pelo menos uma meta chega ou supera o valor alvo.',
      active: goalBadge.value.active,
      toneClass: goalBadge.value.active ? 'soft-accent-subtle' : 'surface-panel',
      buttonLabel: 'Abrir metas',
      to: '/goals',
    },
    {
      id: 'on-time',
      title: 'Tudo quitado',
      summary: onTimeSummary,
      detail: 'Conta apenas despesas com vencimento conhecido e data de pagamento registrada.',
      active: onTimeBadge.value.active,
      toneClass: onTimeBadge.value.active ? 'soft-accent-subtle' : 'surface-panel',
      buttonLabel: 'Revisar mes',
      to: referenceRoute,
    },
  ]
})

const lowestHealthComponent = computed(() => {
  const ordered = [...healthScore.value.breakdown].sort((left, right) => {
    const leftRatio = left.maxScore > 0 ? left.score / left.maxScore : 0
    const rightRatio = right.maxScore > 0 ? right.score / right.maxScore : 0
    return leftRatio - rightRatio
  })

  return ordered[0] || null
})

const actionCards = computed(() => {
  const cards: AchievementActionCard[] = []

  if (!blueMonth.value.active && selectedReferenceMonth.value) {
    cards.push({
      title: 'Virar o mes para o azul',
      detail: `Falta recuperar ${money(Math.abs(Math.min(blueMonth.value.balance, 0)))} no mes atual.`,
      to: `/month/${selectedReferenceMonth.value.year}/${selectedReferenceMonth.value.month}`,
      buttonLabel: 'Abrir detalhes',
    })
  }

  if (!goalBadge.value.active && goalBadge.value.nextGoal) {
    cards.push({
      title: 'Aproximar a proxima meta',
      detail: `A menor distancia agora e ${goalBadge.value.nextGoal.name} com gap de ${money(goalBadge.value.nextGoalGap)}.`,
      to: '/goals',
      buttonLabel: 'Abrir metas',
    })
  }

  if (!onTimeBadge.value.active && onTimeBadge.value.issues.length && selectedReferenceMonth.value) {
    cards.push({
      title: 'Zerar pendencias do vencimento',
      detail: `${onTimeBadge.value.issues.length} conta${onTimeBadge.value.issues.length > 1 ? 's' : ''} ainda bloqueiam o badge Tudo quitado.`,
      to: `/month/${selectedReferenceMonth.value.year}/${selectedReferenceMonth.value.month}`,
      buttonLabel: 'Abrir mes',
    })
  }

  if (healthScore.value.score < 60 && lowestHealthComponent.value) {
    const route = lowestHealthComponent.value.id === 'debts'
      ? '/debts'
      : lowestHealthComponent.value.id === 'goals'
        ? '/goals'
        : '/budget'

    cards.push({
      title: 'Subir o score de saude',
      detail: `O componente mais fraco hoje e ${lowestHealthComponent.value.label.toLowerCase()}: ${lowestHealthComponent.value.detail}.`,
      to: route,
      buttonLabel: 'Abrir pagina',
    })
  }

  return cards
})
</script>

<template>
  <div class="achievements space-y-6">
    <header class="achievements_header card">
      <div class="achievements_intro">
        <div class="achievements_eyebrow s-accent">Fase 15</div>
        <h1 class="achievements_title">Conquistas e saude financeira</h1>
        <p class="achievements_description s-muted">
          Badges do ciclo, score de saude e leitura de consistencia para saber se o mes esta rendendo bem.
        </p>
      </div>

      <div class="achievements_controls">
        <label class="achievements_field">
          <span class="achievements_field_label s-faint">Mes de referencia</span>
          <select v-model="selectedReferenceKey" class="input achievements_select">
            <option v-for="month in actualMonths" :key="month.key" :value="month.key">
              {{ month.fullLabel }}
            </option>
          </select>
        </label>

        <label class="achievements_field">
          <span class="achievements_field_label s-faint">Janela</span>
          <select v-model="selectedWindow" class="input achievements_select">
            <option value="6m">Ultimos 6 meses</option>
            <option value="12m">Ultimos 12 meses</option>
            <option value="all">Todo o historico</option>
          </select>
        </label>

        <div class="achievements_reference soft-accent-subtle">
          <span class="achievements_reference_label s-faint">Atual logico</span>
          <strong class="achievements_reference_value s-text">{{ monthLabel(logicalCurrentMonth.year, logicalCurrentMonth.month) }}</strong>
          <span class="achievements_reference_hint s-faint">Mesmo criterio da dashboard</span>
        </div>
      </div>
    </header>

    <div v-if="!actualMonths.length" class="achievements_empty card">
      <h2 class="achievements_empty_title">Ainda nao ha meses para gamificar</h2>
      <p class="achievements_empty_text s-muted">
        Crie ou popule meses em <strong class="s-text">Planejamento</strong> ou <strong class="s-text">Fixos</strong> para liberar score, badges e historico.
      </p>
      <div class="achievements_empty_actions">
        <NuxtLink to="/planning" class="btn-primary">Abrir planejamento</NuxtLink>
        <NuxtLink to="/settings" class="btn-ghost">Abrir fixos</NuxtLink>
      </div>
    </div>

    <template v-else>
      <section class="achievements_stats">
        <article class="achievements_stat card" :class="scoreToneClass(healthScore.tone)">
          <span class="achievements_stat_label s-faint">Score de saude</span>
          <strong class="achievements_stat_value s-text">{{ healthScore.score }}/100</strong>
          <span class="achievements_stat_meta s-muted">{{ healthScore.label }}</span>
        </article>

        <article class="achievements_stat card">
          <span class="achievements_stat_label s-faint">Badges ativos</span>
          <strong class="achievements_stat_value s-text">{{ activeBadgesCount }}/5</strong>
          <span class="achievements_stat_meta s-muted">No mes de referencia</span>
        </article>

        <article class="achievements_stat card">
          <span class="achievements_stat_label s-faint">Streak atual</span>
          <strong class="achievements_stat_value s-text">{{ currentStreak.count }}</strong>
          <span class="achievements_stat_meta s-muted">Meses positivos consecutivos</span>
        </article>

        <article class="achievements_stat card">
          <span class="achievements_stat_label s-faint">Meses no azul</span>
          <strong class="achievements_stat_value s-text">{{ blueMonthsInWindow }}/{{ filteredMonths.length }}</strong>
          <span class="achievements_stat_meta s-muted">Dentro do recorte selecionado</span>
        </article>
      </section>

      <section class="achievements_badges">
        <article
          v-for="badge in badgeCards"
          :key="badge.id"
          class="achievements_badge card"
          :class="badge.toneClass"
        >
          <div class="achievements_badge_header">
            <div class="achievements_badge_copy">
              <span class="achievements_badge_label s-faint">{{ badge.title }}</span>
              <strong class="achievements_badge_summary s-text">{{ badge.summary }}</strong>
            </div>
            <span class="achievements_badge_state" :class="badge.active ? 's-success' : 's-muted'">
              {{ badge.active ? 'Ativo' : 'Pendente' }}
            </span>
          </div>
          <p class="achievements_badge_detail s-muted">{{ badge.detail }}</p>
          <NuxtLink :to="badge.to" class="btn-ghost achievements_badge_button">{{ badge.buttonLabel }}</NuxtLink>
        </article>
      </section>

      <section class="achievements_visuals">
        <article class="achievements_panel card">
          <div class="achievements_panel_header">
            <div>
              <h2 class="achievements_panel_title">Saldo e gasto do recorte</h2>
              <p class="achievements_panel_description s-muted">
                O saldo mostra se o mes ficou no azul. A linha tracejada compara com a media dos 3 meses anteriores.
              </p>
            </div>
          </div>
          <div class="achievements_chart">
            <LineTrendChart :labels="historyLabels" :datasets="balanceTrendDatasets" />
          </div>
        </article>

        <article class="achievements_panel card">
          <div class="achievements_panel_header">
            <div>
              <h2 class="achievements_panel_title">Historico de badges</h2>
              <p class="achievements_panel_description s-muted">
                Leitura mensal das tres conquistas operacionais que dependem diretamente do comportamento do mes.
              </p>
            </div>
          </div>
          <div class="achievements_chart">
            <GroupedBarChart :labels="historyLabels" :datasets="badgeHistoryDatasets" value-mode="number" />
          </div>
        </article>
      </section>

      <section class="achievements_health">
        <article class="achievements_panel card">
          <div class="achievements_panel_header">
            <div>
              <h2 class="achievements_panel_title">Componentes do score</h2>
              <p class="achievements_panel_description s-muted">
                O score mistura saldo, limites, metas e dividas para chegar a uma nota unica de 0 a 100.
              </p>
            </div>
          </div>
          <div class="achievements_chart achievements_chart--compact">
            <HorizontalValueChart :items="healthBreakdownItems" value-mode="number" />
          </div>
          <div class="achievements_breakdown">
            <article v-for="item in healthScore.breakdown" :key="item.id" class="achievements_breakdown_item surface-panel">
              <strong class="achievements_breakdown_value s-text">{{ item.label }}: {{ item.score }}/{{ item.maxScore }}</strong>
              <span class="achievements_breakdown_detail s-muted">{{ item.detail }}</span>
            </article>
          </div>
        </article>

        <article class="achievements_panel card">
          <div class="achievements_panel_header">
            <div>
              <h2 class="achievements_panel_title">Guardrails do mes</h2>
              <p class="achievements_panel_description s-muted">
                Orcamentos e spending limits entram aqui para mostrar o que ainda esta no trilho e o que ja extrapolou.
              </p>
            </div>
          </div>

          <div v-if="!healthScore.guardrails.length" class="achievements_placeholder surface-panel">
            <strong class="s-text">Nenhum guardrail ativo</strong>
            <span class="s-muted">Cadastre orcamentos em /budget ou spending limits em /settings para o score usar esse eixo com mais precisao.</span>
          </div>

          <div v-else class="achievements_guardrails">
            <article
              v-for="guardrail in healthScore.guardrails"
              :key="guardrail.id"
              class="achievements_guardrail"
              :class="budgetToneClass(guardrail)"
            >
              <div class="achievements_guardrail_header">
                <strong class="achievements_guardrail_name s-text">{{ guardrail.label }}</strong>
                <span class="achievements_guardrail_value s-muted">{{ money(guardrail.current) }} / {{ money(guardrail.limit) }}</span>
              </div>
              <div class="achievements_guardrail_bar">
                <span
                  class="achievements_guardrail_fill"
                  :style="{ width: `${Math.min((guardrail.current / guardrail.limit) * 100, 100)}%` }"
                />
              </div>
              <span class="achievements_guardrail_hint s-faint">Alerta em {{ percent(guardrail.warningAt, 0) }}</span>
            </article>
          </div>
        </article>
      </section>

      <section class="achievements_details">
        <article class="achievements_panel card">
          <div class="achievements_panel_header">
            <div>
              <h2 class="achievements_panel_title">Pendencias do badge Tudo quitado</h2>
              <p class="achievements_panel_description s-muted">
                Esta lista so mostra despesas com vencimento conhecido que ainda estao atrasadas, sem data de quitacao ou em aberto.
              </p>
            </div>
            <NuxtLink
              v-if="selectedReferenceMonth"
              :to="`/month/${selectedReferenceMonth.year}/${selectedReferenceMonth.month}`"
              class="btn-ghost achievements_panel_button"
            >
              Abrir mes
            </NuxtLink>
          </div>

          <div v-if="!onTimeBadge.issues.length" class="achievements_placeholder soft-success">
            <strong class="s-text">Sem bloqueios neste eixo</strong>
            <span class="s-muted">Todas as contas rastreaveis deste mes foram pagas dentro do vencimento.</span>
          </div>

          <div v-else class="achievements_issue_list">
            <article v-for="issue in onTimeBadge.issues.slice(0, 8)" :key="`${issue.name}-${issue.dueDate}`" class="achievements_issue surface-panel">
              <div class="achievements_issue_header">
                <strong class="achievements_issue_name s-text">{{ issue.name }}</strong>
                <span class="achievements_issue_due s-muted">Vencia em {{ issue.dueDate.split('-').reverse().join('/') }}</span>
              </div>
              <span class="achievements_issue_status s-faint">{{ dueStatusLabel(issue.status) }}</span>
              <span v-if="issue.paidAt" class="achievements_issue_paid s-muted">Pago em {{ issue.paidAt.split('-').reverse().join('/') }}</span>
            </article>
          </div>
        </article>

        <article class="achievements_panel card">
          <div class="achievements_panel_header">
            <div>
              <h2 class="achievements_panel_title">Acoes para subir de nivel</h2>
              <p class="achievements_panel_description s-muted">
                Sugestoes praticas com base nos badges pendentes e no componente mais fraco do score atual.
              </p>
            </div>
          </div>

          <div v-if="!actionCards.length" class="achievements_placeholder soft-success">
            <strong class="s-text">Quadro sob controle</strong>
            <span class="s-muted">Os principais badges estao ativos e o score nao indica nenhuma urgencia critica.</span>
          </div>

          <div v-else class="achievements_action_list">
            <article v-for="action in actionCards" :key="action.title" class="achievements_action surface-panel">
              <div class="achievements_action_copy">
                <strong class="achievements_action_title s-text">{{ action.title }}</strong>
                <span class="achievements_action_detail s-muted">{{ action.detail }}</span>
              </div>
              <NuxtLink :to="action.to" class="btn-ghost achievements_action_button">{{ action.buttonLabel }}</NuxtLink>
            </article>
          </div>
        </article>
      </section>
    </template>
  </div>
</template>

<style scoped lang="scss">
.achievements {
  display: flex;
  flex-direction: column;
}

.achievements_header {
  display: flex;
  justify-content: space-between;
  gap: 1.5rem;
  flex-wrap: wrap;
}

.achievements_intro {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  max-width: 44rem;
}

.achievements_eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.achievements_title {
  margin: 0;
  font-size: clamp(1.8rem, 2.4vw, 2.5rem);
  line-height: 1.05;
}

.achievements_description {
  margin: 0;
  max-width: 42rem;
}

.achievements_controls {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.875rem;
  width: min(100%, 36rem);
}

.achievements_field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.achievements_field_label {
  font-size: 0.8rem;
}

.achievements_select {
  width: 100%;
}

.achievements_reference {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.875rem 1rem;
  border-radius: 1rem;
}

.achievements_reference_label,
.achievements_reference_hint {
  font-size: 0.8rem;
}

.achievements_reference_value {
  font-size: 1rem;
}

.achievements_empty,
.achievements_placeholder {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.achievements_empty_title,
.achievements_panel_title {
  margin: 0;
  font-size: 1.05rem;
}

.achievements_empty_text,
.achievements_panel_description {
  margin: 0;
}

.achievements_empty_actions {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.achievements_stats,
.achievements_badges,
.achievements_visuals,
.achievements_health,
.achievements_details {
  display: grid;
  gap: 1rem;
}

.achievements_stats {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.achievements_badges {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.achievements_visuals,
.achievements_health,
.achievements_details {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.achievements_stat {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.achievements_stat_label,
.achievements_stat_meta {
  font-size: 0.85rem;
}

.achievements_stat_value {
  font-size: 1.75rem;
  line-height: 1;
}

.achievements_badge {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  min-height: 100%;
}

.achievements_badge_header {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  align-items: flex-start;
}

.achievements_badge_copy {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.achievements_badge_label,
.achievements_badge_state,
.achievements_badge_detail {
  font-size: 0.85rem;
}

.achievements_badge_summary {
  font-size: 1rem;
  line-height: 1.35;
}

.achievements_badge_button {
  width: fit-content;
  margin-top: auto;
}

.achievements_panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-height: 100%;
}

.achievements_panel_header {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  align-items: flex-start;
}

.achievements_panel_button {
  white-space: nowrap;
}

.achievements_chart {
  height: 20rem;
}

.achievements_chart--compact {
  height: 17rem;
}

.achievements_breakdown {
  display: grid;
  gap: 0.75rem;
}

.achievements_breakdown_item,
.achievements_issue,
.achievements_action {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 0.9rem 1rem;
  border-radius: 1rem;
}

.achievements_breakdown_value,
.achievements_issue_name,
.achievements_action_title,
.achievements_guardrail_name {
  font-size: 0.95rem;
}

.achievements_breakdown_detail,
.achievements_issue_status,
.achievements_issue_paid,
.achievements_action_detail,
.achievements_guardrail_hint,
.achievements_guardrail_value {
  font-size: 0.85rem;
}

.achievements_guardrails,
.achievements_issue_list,
.achievements_action_list {
  display: grid;
  gap: 0.75rem;
}

.achievements_guardrail {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.9rem 1rem;
  border-radius: 1rem;
}

.achievements_guardrail_header,
.achievements_issue_header {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  align-items: center;
}

.achievements_guardrail_bar {
  width: 100%;
  height: 0.55rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-border) 70%, transparent);
  overflow: hidden;
}

.achievements_guardrail_fill {
  display: block;
  height: 100%;
  background: var(--color-accent);
  border-radius: inherit;
}

.achievements_action {
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.achievements_action_copy {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.achievements_action_button {
  white-space: nowrap;
}

@media (max-width: 1180px) {
  .achievements_stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .achievements_badges,
  .achievements_visuals,
  .achievements_health,
  .achievements_details {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 820px) {
  .achievements_header {
    flex-direction: column;
  }

  .achievements_controls {
    grid-template-columns: 1fr;
    width: 100%;
  }

  .achievements_stats {
    grid-template-columns: 1fr;
  }

  .achievements_panel_header,
  .achievements_guardrail_header,
  .achievements_issue_header,
  .achievements_action {
    flex-direction: column;
    align-items: flex-start;
  }

  .achievements_chart,
  .achievements_chart--compact {
    height: 16rem;
  }
}
</style>
