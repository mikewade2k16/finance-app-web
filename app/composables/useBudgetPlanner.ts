import type {
  Category,
  SavingsGoal,
  WishlistItem,
} from '~/stores/finance'

export interface BudgetHistoryMonth {
  key: string
  year: number
  month: number
  total: number
  balance: number
  finalized: boolean
  byCategory: Record<Category, number>
}

export interface CategoryBudgetSuggestion {
  category: Category
  suggestedAmount: number
  averageAmount: number
  highestAmount: number
  monthsUsed: number
}

export interface SpendingVelocitySnapshot {
  dailyAverage: number
  projectedTotal: number
  remainingBudget: number
  projectedPercent: number | null
  exhaustionDay: number | null
  daysToExceed: number | null
}

export interface LeftoverSuggestionPlan {
  mode: 'none' | 'goal_only' | 'wishlist_only' | 'split' | 'reserve_first'
  goalAmount: number
  wishlistAmount: number
  goalId?: string
  wishlistId?: string
  message: string
}

export interface EmergencyReserveStatus {
  reserveAmount: number
  monthlyBase: number
  monthsCovered: number
  targetMonths: number
  targetAmount: number
  gapAmount: number
  tone: 'success' | 'warning' | 'danger'
}

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function roundToStep(value: number, step: number) {
  if (step <= 0) return roundCurrency(value)
  return roundCurrency(Math.round(value / step) * step)
}

function average(values: number[]) {
  if (!values.length) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function weightedAverage(values: number[]) {
  if (!values.length) return 0

  const totalWeight = values.reduce((sum, _, index) => sum + index + 1, 0)
  return values.reduce((sum, value, index) => sum + (value * (index + 1)), 0) / totalWeight
}

function priorityWeight(priority: WishlistItem['priority']) {
  if (priority === 'high') return 3
  if (priority === 'medium') return 2
  return 1
}

export function suggestCategoryBudgets(
  months: BudgetHistoryMonth[],
  categories: Category[],
): CategoryBudgetSuggestion[] {
  const recentMonths = months.slice(-6)

  return categories.map((category) => {
    const values = recentMonths
      .map(month => month.byCategory[category] || 0)
      .filter(value => value > 0)

    if (!values.length) {
      return {
        category,
        suggestedAmount: 0,
        averageAmount: 0,
        highestAmount: 0,
        monthsUsed: 0,
      }
    }

    const recentValues = values.slice(-4)
    const averageAmount = roundCurrency(average(values))
    const weighted = weightedAverage(recentValues)
    const highestAmount = Math.max(...values)
    const padded = Math.max(weighted, averageAmount) * 1.08

    return {
      category,
      suggestedAmount: roundToStep(padded, 50),
      averageAmount,
      highestAmount,
      monthsUsed: values.length,
    }
  })
}

export function calculateSpendingVelocity(
  spent: number,
  budget: number,
  daysElapsed: number,
  daysInMonth: number,
): SpendingVelocitySnapshot {
  const safeDaysElapsed = Math.max(daysElapsed, 1)
  const dailyAverage = spent > 0 ? roundCurrency(spent / safeDaysElapsed) : 0
  const projectedTotal = dailyAverage > 0 ? roundCurrency(dailyAverage * daysInMonth) : spent
  const remainingBudget = roundCurrency(budget - spent)
  const projectedPercent = budget > 0
    ? roundCurrency((projectedTotal / budget) * 100)
    : null
  const exhaustionDay = budget > 0 && dailyAverage > 0
    ? Math.ceil(budget / dailyAverage)
    : null
  const daysToExceed = exhaustionDay == null
    ? null
    : Math.max(exhaustionDay - safeDaysElapsed, 0)

  return {
    dailyAverage,
    projectedTotal,
    remainingBudget,
    projectedPercent,
    exhaustionDay,
    daysToExceed,
  }
}

export function pickReserveAmount(goals: SavingsGoal[]) {
  const reserveGoals = goals.filter(goal => goal.name.toLowerCase().includes('reserva'))
  const reserveAmount = reserveGoals.length > 0
    ? reserveGoals.reduce((sum, goal) => sum + goal.currentAmount, 0)
    : goals.reduce((sum, goal) => sum + goal.currentAmount, 0)

  return roundCurrency(reserveAmount)
}

export function calculateEmergencyReserve(
  reserveAmount: number,
  monthlyBase: number,
  targetMonths = 6,
): EmergencyReserveStatus {
  const safeMonthlyBase = Math.max(monthlyBase, 0)
  const safeReserve = Math.max(reserveAmount, 0)
  const monthsCovered = safeMonthlyBase > 0
    ? roundCurrency(safeReserve / safeMonthlyBase)
    : 0
  const targetAmount = roundCurrency(safeMonthlyBase * targetMonths)
  const gapAmount = roundCurrency(Math.max(targetAmount - safeReserve, 0))
  const tone = monthsCovered >= targetMonths
    ? 'success'
    : monthsCovered >= Math.max(targetMonths / 2, 3)
      ? 'warning'
      : 'danger'

  return {
    reserveAmount: safeReserve,
    monthlyBase: safeMonthlyBase,
    monthsCovered,
    targetMonths,
    targetAmount,
    gapAmount,
    tone,
  }
}

export function suggestLeftoverDistribution(
  leftover: number,
  goals: SavingsGoal[],
  wishlist: WishlistItem[],
  reserveMonthsCovered: number,
): LeftoverSuggestionPlan {
  const safeLeftover = roundCurrency(Math.max(leftover, 0))

  if (safeLeftover <= 0) {
    return {
      mode: 'none',
      goalAmount: 0,
      wishlistAmount: 0,
      message: 'Sem sobra no periodo anterior para redistribuir.',
    }
  }

  const pendingGoals = goals
    .filter(goal => goal.currentAmount < goal.targetAmount)
    .sort((left, right) => {
      if ((left.targetDate || '') !== (right.targetDate || '')) {
        return (left.targetDate || '9999-12').localeCompare(right.targetDate || '9999-12')
      }
      return (left.targetAmount - left.currentAmount) - (right.targetAmount - right.currentAmount)
    })

  const pendingWishlist = wishlist
    .filter(item => !item.purchased)
    .sort((left, right) => {
      const weightDiff = priorityWeight(right.priority) - priorityWeight(left.priority)
      if (weightDiff !== 0) return weightDiff
      return left.estimatedPrice - right.estimatedPrice
    })

  const goal = pendingGoals[0]
  const wish = pendingWishlist[0]

  if (goal && reserveMonthsCovered < 3) {
    return {
      mode: 'reserve_first',
      goalAmount: safeLeftover,
      wishlistAmount: 0,
      goalId: goal.id,
      message: 'Reserva ainda curta. Vale jogar toda a sobra nas metas antes de abrir novas compras.',
    }
  }

  if (goal && wish) {
    const goalAmount = roundCurrency(safeLeftover * 0.7)
    const wishlistAmount = roundCurrency(safeLeftover - goalAmount)

    return {
      mode: 'split',
      goalAmount,
      wishlistAmount,
      goalId: goal.id,
      wishlistId: wish.id,
      message: 'Sobra dividida entre metas prioritarias e wishlist sem travar o caixa do proximo ciclo.',
    }
  }

  if (goal) {
    return {
      mode: 'goal_only',
      goalAmount: safeLeftover,
      wishlistAmount: 0,
      goalId: goal.id,
      message: 'Sem wishlist pendente urgente. A melhor alocacao agora e reforcar as metas.',
    }
  }

  if (wish) {
    return {
      mode: 'wishlist_only',
      goalAmount: 0,
      wishlistAmount: safeLeftover,
      wishlistId: wish.id,
      message: 'Sem metas em aberto. A sobra pode acelerar a wishlist ativa.',
    }
  }

  return {
    mode: 'none',
    goalAmount: 0,
    wishlistAmount: 0,
    message: 'Ainda nao existem metas ou wishlist para receber esta sobra.',
  }
}
