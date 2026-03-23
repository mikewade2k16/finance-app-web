import type {
  Card,
  Category,
  Expense,
  ExpenseTag,
  FixedTemplate,
  MonthData,
} from '~/stores/finance'
import { resolveExpenseDueDay } from '~/stores/finance'
import { EXPENSE_TAG_META, suggestExpenseTags } from '~/utils/expenseTags'

export interface CutAnalysisResult {
  totalTagged: number
  essentialTotal: number
  leisureTotal: number
  cuttableTotal: number
  cuttableShare: number
  topCuttable: Expense[]
}

export interface QuickActionItem {
  id: string
  name: string
  amount: number
  dueDay?: number
  dueLabel: string
  category: Category
  tags: ExpenseTag[]
}

export interface WeeklySummaryResult {
  trackedDay: number
  weekStartDay: number
  weekEndDay: number
  weekSpent: number
  daysLeftInMonth: number
  remainingBalance: number
  averagePerDay: number
  topItems: Array<{
    name: string
    amount: number
  }>
}

function normalizeText(value: string | undefined) {
  return (value || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()
}

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate()
}

function monthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

function extractActivityPoints(expense: Expense, key: string) {
  const points: Array<{ day: number; amount: number }> = []

  for (const entry of expense.entries || []) {
    if (!entry.date?.startsWith(`${key}-`)) continue
    const day = Number(entry.date.slice(-2))
    if (day > 0) {
      points.push({ day, amount: entry.amount })
    }
  }

  if (!points.length && expense.paidAt?.startsWith(`${key}-`)) {
    const day = Number(expense.paidAt.slice(-2))
    if (day > 0) {
      points.push({ day, amount: expense.amount })
    }
  }

  return points
}

export function buildCutAnalysis(expenses: Expense[]): CutAnalysisResult {
  const taggedExpenses = expenses.filter(expense => expense.tags?.length)
  const essentialTotal = taggedExpenses
    .filter(expense => expense.tags?.includes('essencial'))
    .reduce((sum, expense) => sum + expense.amount, 0)
  const leisureTotal = taggedExpenses
    .filter(expense => expense.tags?.includes('lazer'))
    .reduce((sum, expense) => sum + expense.amount, 0)
  const cuttableExpenses = taggedExpenses
    .filter(expense => expense.tags?.includes('pode_cortar'))
    .sort((left, right) => right.amount - left.amount)
  const cuttableTotal = cuttableExpenses.reduce((sum, expense) => sum + expense.amount, 0)
  const totalTagged = taggedExpenses.reduce((sum, expense) => sum + expense.amount, 0)

  return {
    totalTagged: roundCurrency(totalTagged),
    essentialTotal: roundCurrency(essentialTotal),
    leisureTotal: roundCurrency(leisureTotal),
    cuttableTotal: roundCurrency(cuttableTotal),
    cuttableShare: totalTagged > 0 ? roundCurrency((cuttableTotal / totalTagged) * 100) : 0,
    topCuttable: cuttableExpenses.slice(0, 4),
  }
}

export function buildQuickActionItems(
  month: MonthData | null | undefined,
  templates: FixedTemplate[],
  cards: Card[],
): QuickActionItem[] {
  if (!month) return []

  return month.expenses
    .filter(expense => !expense.paid)
    .map((expense) => {
      const dueDay = resolveExpenseDueDay(expense, templates, cards)
      return {
        id: expense.id,
        name: expense.name,
        amount: expense.amount,
        dueDay,
        dueLabel: dueDay ? `Vence dia ${dueDay}` : 'Sem vencimento definido',
        category: expense.category,
        tags: expense.tags || [],
      }
    })
    .sort((left, right) => {
      if ((left.dueDay || 99) !== (right.dueDay || 99)) {
        return (left.dueDay || 99) - (right.dueDay || 99)
      }
      return right.amount - left.amount
    })
    .slice(0, 6)
}

export function calculateWeeklySummary(input: {
  month: MonthData | null | undefined
  totalIncome: number
  calendarYear: number
  calendarMonth: number
  todayDay: number
}): WeeklySummaryResult | null {
  const month = input.month
  if (!month) return null

  const key = monthKey(month.year, month.month)
  const activityPoints = month.expenses
    .flatMap(expense => extractActivityPoints(expense, key))
    .sort((left, right) => left.day - right.day)

  const isCalendarMonth = month.year === input.calendarYear && month.month === input.calendarMonth
  const trackedDay = month.finalized
    ? daysInMonth(month.year, month.month)
    : isCalendarMonth
      ? input.todayDay
      : activityPoints.at(-1)?.day || 1

  const weekEndDay = Math.min(Math.max(trackedDay, 1), daysInMonth(month.year, month.month))
  const weekStartDay = Math.max(weekEndDay - 6, 1)
  const weekPoints = activityPoints.filter(point => point.day >= weekStartDay && point.day <= weekEndDay)
  const topMap = new Map<string, number>()

  for (const expense of month.expenses) {
    const total = extractActivityPoints(expense, key)
      .filter(point => point.day >= weekStartDay && point.day <= weekEndDay)
      .reduce((sum, point) => sum + point.amount, 0)

    if (total > 0) {
      topMap.set(expense.name, roundCurrency((topMap.get(expense.name) || 0) + total))
    }
  }

  const weekSpent = roundCurrency(weekPoints.reduce((sum, point) => sum + point.amount, 0))
  const averagePerDay = roundCurrency(weekSpent / Math.max((weekEndDay - weekStartDay) + 1, 1))
  const monthTotal = month.expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const remainingBalance = roundCurrency(input.totalIncome - monthTotal)
  const daysLeftInMonth = Math.max(daysInMonth(month.year, month.month) - weekEndDay, 0)
  const topItems = Array.from(topMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((left, right) => right.amount - left.amount)
    .slice(0, 3)

  return {
    trackedDay: weekEndDay,
    weekStartDay,
    weekEndDay,
    weekSpent,
    daysLeftInMonth,
    remainingBalance,
    averagePerDay,
    topItems,
  }
}
