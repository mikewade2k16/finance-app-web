import type {
  Card,
  CategoryBudget,
  Expense,
  FixedTemplate,
  MonthData,
  SavingsGoal,
  SpendingLimit,
} from '~/stores/finance'
import { resolveExpenseDueDay } from '~/stores/finance'

export interface AchievementMonthInput {
  key: string
  year: number
  month: number
  totalIncome: number
  totalSpent: number
  balance: number
  finalized: boolean
  expenses: Expense[]
}

export interface BlueMonthResult {
  active: boolean
  balance: number
  totalIncome: number
  totalSpent: number
}

export interface StreakResult {
  active: boolean
  count: number
  supportingKeys: string[]
}

export interface EconomistResult {
  active: boolean
  currentSpent: number
  averageSpent: number | null
  difference: number | null
  basedOnKeys: string[]
}

export interface GoalBadgeResult {
  active: boolean
  completedCount: number
  completedGoals: SavingsGoal[]
  nextGoal: SavingsGoal | null
  nextGoalGap: number
}

export interface OnTimeIssue {
  name: string
  dueDate: string
  paidAt?: string
  status: 'late' | 'unpaid' | 'missing_date'
}

export interface OnTimeResult {
  active: boolean
  trackedCount: number
  paidOnTimeCount: number
  lateCount: number
  unpaidCount: number
  missingDateCount: number
  issues: OnTimeIssue[]
}

export interface GuardrailUsage {
  id: string
  label: string
  current: number
  limit: number
  warningAt: number
}

export interface HealthScoreBreakdown {
  id: string
  label: string
  score: number
  maxScore: number
  detail: string
  colorVar: string
}

export interface HealthScoreResult {
  score: number
  label: string
  tone: 'success' | 'warning' | 'danger' | 'accent'
  breakdown: HealthScoreBreakdown[]
  guardrails: GuardrailUsage[]
}

export interface MonthlyBadgeHistoryPoint {
  key: string
  label: string
  blueMonth: number
  economist: number
  onTime: number
  total: number
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function roundScore(value: number) {
  return Math.round((value + Number.EPSILON) * 10) / 10
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate()
}

function monthDate(year: number, month: number, day: number) {
  const safeDay = Math.min(Math.max(Math.round(day), 1), daysInMonth(year, month))
  return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`
}

function average(values: number[]) {
  if (!values.length) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function guardrailScore(item: GuardrailUsage) {
  if (item.limit <= 0) return 0
  const safeLimit = item.limit * clamp(item.warningAt, 0, 100) / 100
  if (item.current <= safeLimit) return 1
  if (item.current <= item.limit) return 0.6
  return 0
}

function debtTone(score: number) {
  if (score >= 80) return 'success' as const
  if (score >= 60) return 'accent' as const
  if (score >= 40) return 'warning' as const
  return 'danger' as const
}

export function calculateBlueMonth(month: AchievementMonthInput | null): BlueMonthResult {
  if (!month) {
    return {
      active: false,
      balance: 0,
      totalIncome: 0,
      totalSpent: 0,
    }
  }

  return {
    active: month.balance > 0,
    balance: month.balance,
    totalIncome: month.totalIncome,
    totalSpent: month.totalSpent,
  }
}

export function calculatePositiveStreak(
  months: AchievementMonthInput[],
  referenceKey: string,
): StreakResult {
  const referenceIndex = months.findIndex(month => month.key === referenceKey)
  if (referenceIndex === -1) {
    return { active: false, count: 0, supportingKeys: [] }
  }

  const supportingKeys: string[] = []

  for (let index = referenceIndex; index >= 0; index -= 1) {
    const month = months[index]
    if (month.balance <= 0) break
    supportingKeys.unshift(month.key)
  }

  return {
    active: supportingKeys.length >= 2,
    count: supportingKeys.length,
    supportingKeys,
  }
}

export function calculateEconomistBadge(
  months: AchievementMonthInput[],
  referenceKey: string,
): EconomistResult {
  const referenceIndex = months.findIndex(month => month.key === referenceKey)
  if (referenceIndex === -1) {
    return {
      active: false,
      currentSpent: 0,
      averageSpent: null,
      difference: null,
      basedOnKeys: [],
    }
  }

  const current = months[referenceIndex]
  const history = months.slice(Math.max(referenceIndex - 3, 0), referenceIndex)
  if (history.length < 3) {
    return {
      active: false,
      currentSpent: current.totalSpent,
      averageSpent: null,
      difference: null,
      basedOnKeys: history.map(month => month.key),
    }
  }

  const averageSpent = average(history.map(month => month.totalSpent))

  return {
    active: current.totalSpent < averageSpent,
    currentSpent: current.totalSpent,
    averageSpent,
    difference: current.totalSpent - averageSpent,
    basedOnKeys: history.map(month => month.key),
  }
}

export function calculateGoalBadge(goals: SavingsGoal[]): GoalBadgeResult {
  const completedGoals = goals
    .filter(goal => goal.targetAmount > 0 && goal.currentAmount >= goal.targetAmount)
    .sort((left, right) => left.name.localeCompare(right.name))

  const nextGoal = goals
    .filter(goal => goal.targetAmount > 0 && goal.currentAmount < goal.targetAmount)
    .sort((left, right) => {
      const leftGap = left.targetAmount - left.currentAmount
      const rightGap = right.targetAmount - right.currentAmount
      return leftGap - rightGap
    })[0] || null

  return {
    active: completedGoals.length > 0,
    completedCount: completedGoals.length,
    completedGoals,
    nextGoal,
    nextGoalGap: nextGoal ? Math.max(nextGoal.targetAmount - nextGoal.currentAmount, 0) : 0,
  }
}

export function calculateOnTimeBadge(
  month: AchievementMonthInput | MonthData | null,
  templates: FixedTemplate[],
  cards: Card[],
): OnTimeResult {
  if (!month) {
    return {
      active: false,
      trackedCount: 0,
      paidOnTimeCount: 0,
      lateCount: 0,
      unpaidCount: 0,
      missingDateCount: 0,
      issues: [],
    }
  }

  const issues: OnTimeIssue[] = []
  let trackedCount = 0
  let paidOnTimeCount = 0
  let lateCount = 0
  let unpaidCount = 0
  let missingDateCount = 0

  for (const expense of month.expenses) {
    const dueDay = resolveExpenseDueDay(expense, templates, cards)
    if (!dueDay) continue

    trackedCount += 1
    const dueDate = monthDate(month.year, month.month, dueDay)

    if (!expense.paid) {
      unpaidCount += 1
      issues.push({ name: expense.name, dueDate, status: 'unpaid' })
      continue
    }

    if (!expense.paidAt) {
      missingDateCount += 1
      issues.push({ name: expense.name, dueDate, status: 'missing_date' })
      continue
    }

    if (expense.paidAt <= dueDate) {
      paidOnTimeCount += 1
      continue
    }

    lateCount += 1
    issues.push({ name: expense.name, dueDate, paidAt: expense.paidAt, status: 'late' })
  }

  return {
    active: trackedCount > 0 && paidOnTimeCount === trackedCount,
    trackedCount,
    paidOnTimeCount,
    lateCount,
    unpaidCount,
    missingDateCount,
    issues,
  }
}

export function buildGuardrailUsage(
  month: AchievementMonthInput | null,
  budgets: CategoryBudget[],
  limits: SpendingLimit[],
): GuardrailUsage[] {
  if (!month) return []

  const categorySpent = month.expenses.reduce<Record<string, number>>((map, expense) => {
    map[expense.category] = (map[expense.category] || 0) + expense.amount
    return map
  }, {})

  const usages: GuardrailUsage[] = []

  for (const budget of budgets.filter(item => item.active && item.monthlyAmount > 0)) {
    usages.push({
      id: `budget:${budget.id}`,
      label: `Orcamento ${budget.category}`,
      current: categorySpent[budget.category] || 0,
      limit: budget.monthlyAmount,
      warningAt: 80,
    })
  }

  for (const limit of limits.filter(item => item.amount > 0 && (item.category || item.templateId))) {
    const current = month.expenses
      .filter((expense) => {
        if (limit.templateId) return expense.templateId === limit.templateId
        if (limit.category) return expense.category === limit.category
        return false
      })
      .reduce((sum, expense) => sum + expense.amount, 0)

    usages.push({
      id: `limit:${limit.id}`,
      label: limit.name,
      current,
      limit: limit.amount,
      warningAt: limit.alertAt || 80,
    })
  }

  return usages
}

export function calculateHealthScore(input: {
  month: AchievementMonthInput | null
  goals: SavingsGoal[]
  budgets: CategoryBudget[]
  limits: SpendingLimit[]
  debtMonthlyPayment: number
  debtRemainingBalance: number
}): HealthScoreResult {
  const month = input.month
  const totalIncome = month?.totalIncome || 0
  const balance = month?.balance || 0

  const balanceNormalized = totalIncome > 0
    ? clamp((balance / totalIncome + 0.05) / 0.25, 0, 1)
    : 0
  const balanceScore = Math.round(balanceNormalized * 35)

  const guardrails = buildGuardrailUsage(month, input.budgets, input.limits)
  const guardrailNormalized = guardrails.length
    ? average(guardrails.map(item => guardrailScore(item)))
    : 0.5
  const guardrailScoreValue = Math.round(guardrailNormalized * 20)

  const goals = input.goals.filter(goal => goal.targetAmount > 0)
  const goalProgressAverage = goals.length
    ? average(goals.map(goal => clamp(goal.currentAmount / goal.targetAmount, 0, 1)))
    : 0.5
  const completedRatio = goals.length
    ? goals.filter(goal => goal.currentAmount >= goal.targetAmount).length / goals.length
    : 0
  const goalsNormalized = clamp((goalProgressAverage * 0.8) + (completedRatio * 0.2), 0, 1)
  const goalsScore = Math.round(goalsNormalized * 20)

  const debtRatio = totalIncome > 0 ? input.debtMonthlyPayment / totalIncome : (input.debtMonthlyPayment > 0 ? 1 : 0)
  const debtPaymentNormalized = input.debtMonthlyPayment <= 0
    ? 1
    : clamp(1 - Math.max(debtRatio - 0.1, 0) / 0.25, 0, 1)
  const debtBalanceNormalized = input.debtRemainingBalance <= 0
    ? 1
    : clamp(1 - (input.debtRemainingBalance / Math.max(totalIncome * 12, 1)), 0, 1)
  const debtNormalized = clamp((debtPaymentNormalized * 0.65) + (debtBalanceNormalized * 0.35), 0, 1)
  const debtScoreValue = Math.round(debtNormalized * 25)

  const breakdown: HealthScoreBreakdown[] = [
    {
      id: 'balance',
      label: 'Saldo',
      score: balanceScore,
      maxScore: 35,
      detail: totalIncome > 0
        ? `${roundScore((balance / totalIncome) * 100)}% da renda livre no mes`
        : 'Sem renda suficiente para medir folga',
      colorVar: '--color-success',
    },
    {
      id: 'guardrails',
      label: 'Limites',
      score: guardrailScoreValue,
      maxScore: 20,
      detail: guardrails.length
        ? `${guardrails.filter(item => item.current <= item.limit).length}/${guardrails.length} guardrails dentro do teto`
        : 'Sem orcamentos ou limites suficientes configurados',
      colorVar: '--color-warning',
    },
    {
      id: 'goals',
      label: 'Metas',
      score: goalsScore,
      maxScore: 20,
      detail: goals.length
        ? `${goals.filter(goal => goal.currentAmount >= goal.targetAmount).length}/${goals.length} metas concluidas`
        : 'Sem metas cadastradas para pontuar',
      colorVar: '--color-accent',
    },
    {
      id: 'debts',
      label: 'Dividas',
      score: debtScoreValue,
      maxScore: 25,
      detail: totalIncome > 0
        ? `${roundScore(debtRatio * 100)}% da renda comprometida com dividas`
        : 'Sem base de renda para comparar dividas',
      colorVar: '--color-danger',
    },
  ]

  const score = breakdown.reduce((sum, item) => sum + item.score, 0)

  return {
    score,
    label: score >= 80
      ? 'Saudavel'
      : score >= 60
        ? 'Estavel'
        : score >= 40
          ? 'Atencao'
          : 'Critico',
    tone: debtTone(score),
    breakdown,
    guardrails,
  }
}

export function buildMonthlyBadgeHistory(
  months: AchievementMonthInput[],
  templates: FixedTemplate[],
  cards: Card[],
): MonthlyBadgeHistoryPoint[] {
  return months.map((month, index) => {
    const economist = calculateEconomistBadge(months.slice(0, index + 1), month.key)
    const onTime = calculateOnTimeBadge(month, templates, cards)
    const blue = calculateBlueMonth(month)

    const total = Number(blue.active) + Number(economist.active) + Number(onTime.active)

    return {
      key: month.key,
      label: month.key,
      blueMonth: Number(blue.active),
      economist: Number(economist.active),
      onTime: Number(onTime.active),
      total,
    }
  })
}
