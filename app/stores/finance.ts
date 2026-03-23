import { acceptHMRUpdate, defineStore } from 'pinia'

import { suggestExpenseTags } from '~/utils/expenseTags'

export type Category = 'cards' | 'fixed' | 'loans' | 'variable'
export type LoanLenderType = 'person' | 'card' | 'other'
export type ExpenseTag = 'essencial' | 'lazer' | 'pode_cortar'

// â”€â”€â”€ Card registry â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface Card {
  id: string
  name: string       // "Nubank", "Digio", "Banco Pan"
  person?: string    // "mk", "ange" â€” de quem Ã© o cartÃ£o
  color?: string     // opcional, para display
  dueDay?: number    // dia do mÃªs que vence a fatura (1â€“31)
  closingDay?: number // dia do mÃªs que fecha a fatura (1â€“31)
}

// â”€â”€â”€ Fixed income templates (entradas fixas) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface IncomeTemplate {
  id: string
  name: string          // "SalÃ¡rio", "Freelance", "Aluguel recebido"
  amount: number
  person?: string       // de quem Ã© essa renda (para casal)
  active: boolean
  startMonthKey: string // aplica do mÃªs cadastrado em diante (YYYY-MM)
  note?: string
}

// â”€â”€â”€ Variable income entry per month â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface IncomeEntry {
  id: string
  name: string     // "Hora extra", "Bico", "DevoluÃ§Ã£o"
  amount: number
  person?: string
  note?: string
}

// â”€â”€â”€ Variable expense sub-entries (accumulated) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface ExpenseEntry {
  id: string
  amount: number
  note?: string     // "Uber aeroporto", "Mercado sexta"
  date?: string     // YYYY-MM-DD
}

// â”€â”€â”€ Monthly expense entry â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface Expense {
  id: string
  name: string
  amount: number
  category: Category
  paid: boolean
  paidAt?: string
  tags?: ExpenseTag[]
  person?: string
  note?: string
  templateId?: string
  // Cards
  cardId?: string
  // Loans
  lenderType?: LoanLenderType
  lenderCardId?: string
  lenderName?: string
  installmentCurrent?: number
  installmentTotal?: number
  // Variable accumulated entries (uber, mercado, etc.)
  entries?: ExpenseEntry[]
}

export interface RecurringVariableSuggestion {
  name: string
  suggestedAmount: number
  averageAmount: number
  occurrences: number
  basedOnMonths: string[]
}

// â”€â”€â”€ Monthly data â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface MonthData {
  key: string
  year: number
  month: number
  expenses: Expense[]
  income?: number              // compat legada (valor unico de renda)
  incomeEntries?: IncomeEntry[] // entradas variaveis detalhadas do mes
  finalized?: boolean          // mes finalizado manualmente pelo usuario
  variableSuggestions?: RecurringVariableSuggestion[]
}

// â”€â”€â”€ Fixed templates (saÃ­das fixas) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface FixedTemplate {
  id: string
  name: string
  amount: number
  category: Category
  active: boolean

  // Vencimento e beneficiÃ¡rio
  dueDay?: number       // dia do mÃªs que vence o pagamento (1â€“31)
  beneficiary?: string  // quem recebe: "Edilene", "Brisa Telecom", etc.

  // Cards
  cardId?: string
  person?: string

  // Fixed
  accountName?: string  // "Luz", "Ãgua", "Aluguel"

  // Loans
  lenderType?: LoanLenderType
  lenderCardId?: string
  lenderName?: string
  totalInstallments?: number
  remainingInstallments?: number
  initialRemainingInstallments?: number
  startMonthKey?: string
  remainingBalance?: number
  monthlyInterestRate?: number

  // Variable
  note?: string
}

// â”€â”€â”€ Spending limits â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface SpendingLimit {
  id: string
  name: string          // "Limite Uber", "Limite Mercado"
  amount: number
  category?: Category   // limite por categoria
  templateId?: string   // ou por template especifico
  alertAt: number       // % para alertar (ex: 80 = avisa ao atingir 80%)
}

export interface CategoryBudget {
  id: string
  category: Category
  monthlyAmount: number
  active: boolean
  note?: string
}

export interface Envelope {
  id: string
  name: string
  monthlyAllocation: number
  category?: Category
  templateId?: string
  active: boolean
  note?: string
}

// â”€â”€â”€ Wishlist (compras futuras) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export type WishlistPriority = 'low' | 'medium' | 'high'

export interface WishlistItem {
  id: string
  name: string
  estimatedPrice: number
  priority: WishlistPriority
  notes?: string
  createdAt: string // YYYY-MM
  purchased?: boolean
}

// â”€â”€â”€ Savings goals â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface SavingsGoal {
  id: string
  name: string
  targetAmount: number
  currentAmount: number
  targetDate?: string  // YYYY-MM
  notes?: string
}

// â”€â”€â”€ Store â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const STORAGE_KEY_MONTHS    = 'finance_months'
const STORAGE_KEY_TEMPLATES = 'finance_templates'
const STORAGE_KEY_CARDS     = 'finance_cards'
const STORAGE_KEY_INCOME_TEMPLATES = 'finance_income_templates'
const STORAGE_KEY_LIMITS    = 'finance_limits'
const STORAGE_KEY_CATEGORY_BUDGETS = 'finance_category_budgets'
const STORAGE_KEY_ENVELOPES = 'finance_envelopes'
const STORAGE_KEY_WISHLIST  = 'finance_wishlist'
const STORAGE_KEY_GOALS     = 'finance_goals'

function generateId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

const EXPENSE_TAGS: ExpenseTag[] = ['essencial', 'lazer', 'pode_cortar']
const EXPENSE_TAG_SET = new Set<ExpenseTag>(EXPENSE_TAGS)

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate()
}

function monthDate(year: number, month: number, day: number) {
  const safeDay = Math.min(Math.max(Math.round(day), 1), daysInMonth(year, month))
  return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`
}

export function toMonthNumber(year: number, month: number): number {
  return year * 12 + month
}

export function monthKeyToNumber(key?: string): number | null {
  if (!key) return null
  const [year, month] = key.split('-').map(Number)
  if (!year || !month) return null
  return toMonthNumber(year, month)
}

function clampInstallments(value: number, total: number): number {
  return Math.min(Math.max(Math.round(value), 0), total)
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function roundToStep(value: number, step: number): number {
  if (step <= 0) return roundCurrency(value)
  return roundCurrency(Math.round(value / step) * step)
}

function sanitizeLoanBalance(value: number | undefined, fallback: number): number {
  if (value == null || Number.isNaN(Number(value))) {
    return roundCurrency(Math.max(fallback, 0))
  }

  return roundCurrency(Math.max(Number(value), 0))
}

function sanitizeLoanInterestRate(value: number | undefined): number {
  if (value == null || Number.isNaN(Number(value))) return 0
  return roundCurrency(Math.max(Number(value), 0))
}

function normalizeText(value: string | undefined): string {
  return (value || '').trim().toLowerCase()
}

export function normalizeExpenseTags(tags: Array<ExpenseTag | string> | undefined): ExpenseTag[] | undefined {
  if (!tags?.length) return undefined

  const normalized = Array.from(new Set(
    tags
      .map(tag => normalizeText(String(tag).replace('-', '_')))
      .map((tag) => {
        if (tag === 'pode cortar') return 'pode_cortar'
        return tag
      })
      .filter((tag): tag is ExpenseTag => EXPENSE_TAG_SET.has(tag as ExpenseTag)),
  ))

  return normalized.length ? normalized : undefined
}

function resolveSuggestedExpenseTags(input: {
  name: string
  category: Category
  note?: string
}) {
  return normalizeExpenseTags(suggestExpenseTags(input))
}

export function resolveExpenseDueDay(
  expense: Expense,
  templates: FixedTemplate[],
  cards: Card[],
): number | undefined {
  const template = expense.templateId
    ? templates.find(item => item.id === expense.templateId)
    : undefined

  if (template?.dueDay) return template.dueDay

  const cardId = expense.cardId || template?.cardId
  if (cardId) {
    const card = cards.find(item => item.id === cardId)
    if (card?.dueDay) return card.dueDay
  }

  return undefined
}

function fallbackPaidAt(
  month: MonthData,
  expense: Expense,
  templates: FixedTemplate[],
  cards: Card[],
) {
  const entryDates = (expense.entries || [])
    .map(entry => entry.date)
    .filter((date): date is string => !!date && date.startsWith(`${month.key}-`))
    .sort()

  if (entryDates.length) return entryDates.at(-1)!

  const dueDay = resolveExpenseDueDay(expense, templates, cards)
  if (dueDay) return monthDate(month.year, month.month, dueDay)

  return monthDate(month.year, month.month, Math.min(daysInMonth(month.year, month.month), 28))
}

function migrateLegacyPaymentDates(
  months: Record<string, MonthData>,
  templates: FixedTemplate[],
  cards: Card[],
) {
  let changed = false

  for (const month of Object.values(months)) {
    for (const expense of month.expenses) {
      if (!expense.paid) {
        if (expense.paidAt) {
          delete expense.paidAt
          changed = true
        }
        continue
      }

      const nextPaidAt = expense.paidAt || fallbackPaidAt(month, expense, templates, cards)
      if (expense.paidAt !== nextPaidAt) {
        expense.paidAt = nextPaidAt
        changed = true
      }
    }
  }

  return changed
}

function migrateLegacyExpenseTags(months: Record<string, MonthData>) {
  let changed = false

  for (const month of Object.values(months)) {
    for (const expense of month.expenses) {
      const rawTags = Array.isArray(expense.tags) ? [...expense.tags] : undefined
      const nextTags = normalizeExpenseTags(expense.tags)
      if (!nextTags && expense.tags) {
        delete expense.tags
        changed = true
        continue
      }

      if ((rawTags || []).join('|') !== (nextTags || []).join('|')) {
        expense.tags = nextTags
        changed = true
      }
    }
  }

  return changed
}

function weightedAverage(values: number[]) {
  if (!values.length) return 0
  const totalWeight = values.reduce((sum, _, index) => sum + index + 1, 0)
  return values.reduce((sum, value, index) => sum + (value * (index + 1)), 0) / totalWeight
}

function buildRecurringVariableSuggestions(
  months: MonthData[],
  targetYear: number,
  targetMonth: number,
): RecurringVariableSuggestion[] {
  const targetNumber = toMonthNumber(targetYear, targetMonth)
  const eligibleMonths = months
    .filter(month => toMonthNumber(month.year, month.month) < targetNumber)
    .sort((left, right) => (left.year - right.year) || (left.month - right.month))

  const finalizedMonths = eligibleMonths.filter(month => month.finalized)
  const historyMonths = (finalizedMonths.length >= 2 ? finalizedMonths : eligibleMonths).slice(-6)
  const historyMap = new Map<string, {
    name: string
    amounts: number[]
    monthKeys: string[]
  }>()

  for (const month of historyMonths) {
    const seenThisMonth = new Set<string>()

    for (const expense of month.expenses) {
      if (expense.category !== 'variable') continue

      const normalizedName = normalizeText(expense.name)
      if (!normalizedName || seenThisMonth.has(normalizedName)) continue

      const amount = roundCurrency(expense.entries?.length
        ? expense.entries.reduce((sum, entry) => sum + entry.amount, 0)
        : expense.amount)

      if (amount <= 0) continue

      seenThisMonth.add(normalizedName)

      const history = historyMap.get(normalizedName) || {
        name: expense.name.trim(),
        amounts: [],
        monthKeys: [],
      }

      history.amounts.push(amount)
      history.monthKeys.push(month.key)
      historyMap.set(normalizedName, history)
    }
  }

  return [...historyMap.values()]
    .filter(item => item.amounts.length >= 2)
    .map((item) => {
      const recentAmounts = item.amounts.slice(-4)
      const averageAmount = roundCurrency(
        item.amounts.reduce((sum, amount) => sum + amount, 0) / item.amounts.length,
      )
      const suggestedAmount = roundToStep(
        Math.max(weightedAverage(recentAmounts), averageAmount) * 1.03,
        5,
      )

      return {
        name: item.name,
        suggestedAmount: Math.max(suggestedAmount, 5),
        averageAmount,
        occurrences: item.amounts.length,
        basedOnMonths: item.monthKeys.slice(-4),
      }
    })
    .sort((left, right) => {
      if (right.occurrences !== left.occurrences) return right.occurrences - left.occurrences
      return right.suggestedAmount - left.suggestedAmount
    })
    .slice(0, 8)
}

interface CreateMonthOptions {
  pullTemplates?: boolean
  includeRecurringVariables?: boolean
}

function normalizeCreateMonthOptions(
  value?: boolean | CreateMonthOptions,
): Required<CreateMonthOptions> {
  if (typeof value === 'boolean') {
    return {
      pullTemplates: value,
      includeRecurringVariables: value,
    }
  }

  return {
    pullTemplates: value?.pullTemplates ?? true,
    includeRecurringVariables: value?.includeRecurringVariables ?? true,
  }
}

export function isLoanTemplate(template: FixedTemplate): boolean {
  return template.category === 'loans'
    && !!template.totalInstallments
    && !!template.startMonthKey
}

function hydrateLoanTemplate(template: FixedTemplate): boolean {
  if (!isLoanTemplate(template)) return false

  let changed = false
  const total = Math.max(1, Math.round(template.totalInstallments!))

  if (template.totalInstallments !== total) {
    template.totalInstallments = total
    changed = true
  }

  const currentRemaining = template.remainingInstallments != null
    ? clampInstallments(template.remainingInstallments, total)
    : undefined

  const initialRemaining = template.initialRemainingInstallments != null
    ? clampInstallments(template.initialRemainingInstallments, total)
    : currentRemaining ?? total

  if (template.initialRemainingInstallments !== initialRemaining) {
    template.initialRemainingInstallments = initialRemaining
    changed = true
  }

  if (template.remainingInstallments == null) {
    template.remainingInstallments = initialRemaining
    changed = true
  } else if (template.remainingInstallments !== currentRemaining) {
    template.remainingInstallments = currentRemaining
    changed = true
  }

  const fallbackBalance = roundCurrency((template.remainingInstallments ?? initialRemaining) * Math.max(template.amount, 0))
  const nextBalance = (template.remainingInstallments ?? initialRemaining) === 0
    ? 0
    : sanitizeLoanBalance(template.remainingBalance, fallbackBalance)

  if (template.remainingBalance !== nextBalance) {
    template.remainingBalance = nextBalance
    changed = true
  }

  const nextInterestRate = sanitizeLoanInterestRate(template.monthlyInterestRate)
  if (template.monthlyInterestRate !== nextInterestRate) {
    template.monthlyInterestRate = nextInterestRate
    changed = true
  }

  return changed
}

function getLoanTrackedInstallments(template: FixedTemplate): number {
  if (!template.totalInstallments) return 0
  return clampInstallments(
    template.initialRemainingInstallments ?? template.remainingInstallments ?? template.totalInstallments,
    template.totalInstallments,
  )
}

export function getLoanInstallmentSnapshot(template: FixedTemplate, year: number, month: number) {
  if (!isLoanTemplate(template)) return null

  const start = monthKeyToNumber(template.startMonthKey)
  if (!start) return null

  const total = template.totalInstallments!
  const trackedInstallments = getLoanTrackedInstallments(template)
  const offset = toMonthNumber(year, month) - start
  const installmentCurrent = total - trackedInstallments + offset + 1

  if (offset < 0) {
    return {
      status: 'before' as const,
      installmentCurrent,
      installmentTotal: total,
    }
  }

  if (offset >= trackedInstallments || installmentCurrent > total) {
    return {
      status: 'after' as const,
      installmentCurrent,
      installmentTotal: total,
    }
  }

  return {
    status: 'active' as const,
    installmentCurrent,
    installmentTotal: total,
  }
}

export const useFinanceStore = defineStore('finance', {
  state: () => ({
    months: {} as Record<string, MonthData>,
    templates: [] as FixedTemplate[],
    cards: [] as Card[],
    incomeTemplates: [] as IncomeTemplate[],
    spendingLimits: [] as SpendingLimit[],
    categoryBudgets: [] as CategoryBudget[],
    envelopes: [] as Envelope[],
    wishlist: [] as WishlistItem[],
    savingsGoals: [] as SavingsGoal[],
  }),

  getters: {
    getMonth: (state) => (key: string): MonthData | undefined => state.months[key],

    monthSummary: (state) => (key: string) => {
      const m = state.months[key]
      if (!m) return { total: 0, paid: 0, remaining: 0, byCategory: {} as Record<Category, number> }

      const byCategory: Record<Category, number> = { cards: 0, fixed: 0, loans: 0, variable: 0 }
      let total = 0
      let paid = 0

      for (const exp of m.expenses) {
        total += exp.amount
        byCategory[exp.category] = (byCategory[exp.category] || 0) + exp.amount
        if (exp.paid) paid += exp.amount
      }

      return { total, paid, remaining: total - paid, byCategory }
    },

    // Soma das entradas fixas ativas para um mÃªs (aplica do startMonthKey em diante)
    monthFixedIncome: (state) => (key: string) => {
      const [y, m] = key.split('-').map(Number)
      const monthTotal = y * 12 + m
      return state.incomeTemplates
        .filter(t => {
          if (!t.active) return false
          const [sy, sm] = t.startMonthKey.split('-').map(Number)
          return monthTotal >= sy * 12 + sm
        })
        .reduce((sum, t) => sum + t.amount, 0)
    },

    // Total de entradas de um mÃªs (fixas + variÃ¡veis)
    monthTotalIncome: (state) => (key: string) => {
      const [y, m] = key.split('-').map(Number)
      const monthTotal = y * 12 + m
      const fixed = state.incomeTemplates
        .filter(t => {
          if (!t.active) return false
          const [sy, sm] = t.startMonthKey.split('-').map(Number)
          return monthTotal >= sy * 12 + sm
        })
        .reduce((sum, t) => sum + t.amount, 0)
      const variable = (state.months[key]?.incomeEntries || [])
        .reduce((sum, e) => sum + e.amount, 0)
      return fixed + variable
    },

    // Projected expense total from active templates for a month (even if month not created yet)
    monthProjected: (state) => (key: string): number => {
      const [y, m] = key.split('-').map(Number)
      let total = 0
      for (const t of state.templates) {
        if (!t.active) continue
        if (isLoanTemplate(t)) {
          const snapshot = getLoanInstallmentSnapshot(t, y, m)
          if (!snapshot || snapshot.status !== 'active') continue
        }
        total += t.amount
      }
      return total
    },

    cardById: (state) => (id: string) => state.cards.find(c => c.id === id),

    cardLabel: (state) => (id: string) => {
      const card = state.cards.find(c => c.id === id)
      if (!card) return ''
      return card.person ? `${card.name} (${card.person})` : card.name
    },

    // Retorna limite de gasto para uma categoria no mÃªs
    categorySpent: (state) => (key: string, category: Category) => {
      const m = state.months[key]
      if (!m) return 0
      return m.expenses
        .filter(e => e.category === category)
        .reduce((sum, e) => sum + e.amount, 0)
    },
  },

  actions: {
    // â”€â”€â”€ Storage â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    loadFromStorage() {
      if (typeof localStorage === 'undefined') return
      try {
        const monthsRaw = localStorage.getItem(STORAGE_KEY_MONTHS)
        if (monthsRaw) this.months = JSON.parse(monthsRaw)
        const templatesRaw = localStorage.getItem(STORAGE_KEY_TEMPLATES)
        if (templatesRaw) this.templates = JSON.parse(templatesRaw)
        const cardsRaw = localStorage.getItem(STORAGE_KEY_CARDS)
        if (cardsRaw) this.cards = JSON.parse(cardsRaw)
        const incomeTemplatesRaw = localStorage.getItem(STORAGE_KEY_INCOME_TEMPLATES)
        if (incomeTemplatesRaw) this.incomeTemplates = JSON.parse(incomeTemplatesRaw)
        const limitsRaw = localStorage.getItem(STORAGE_KEY_LIMITS)
        if (limitsRaw) this.spendingLimits = JSON.parse(limitsRaw)
        const categoryBudgetsRaw = localStorage.getItem(STORAGE_KEY_CATEGORY_BUDGETS)
        if (categoryBudgetsRaw) this.categoryBudgets = JSON.parse(categoryBudgetsRaw)
        const envelopesRaw = localStorage.getItem(STORAGE_KEY_ENVELOPES)
        if (envelopesRaw) this.envelopes = JSON.parse(envelopesRaw)
        const wishlistRaw = localStorage.getItem(STORAGE_KEY_WISHLIST)
        if (wishlistRaw) this.wishlist = JSON.parse(wishlistRaw)
        const goalsRaw = localStorage.getItem(STORAGE_KEY_GOALS)
        if (goalsRaw) this.savingsGoals = JSON.parse(goalsRaw)

        let changed = false

        if (migrateLegacyPaymentDates(this.months, this.templates, this.cards)) {
          changed = true
        }

        if (migrateLegacyExpenseTags(this.months)) {
          changed = true
        }

        if (this.syncLoanTemplatesState()) {
          changed = true
        }

        if (changed) {
          this.saveToStorage()
        }
      } catch (e) {
        console.warn('Failed to load from storage', e)
      }
    },

    saveToStorage() {
      if (typeof localStorage === 'undefined') return
      localStorage.setItem(STORAGE_KEY_MONTHS,    JSON.stringify(this.months))
      localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(this.templates))
      localStorage.setItem(STORAGE_KEY_CARDS,     JSON.stringify(this.cards))
      localStorage.setItem(STORAGE_KEY_INCOME_TEMPLATES, JSON.stringify(this.incomeTemplates))
      localStorage.setItem(STORAGE_KEY_LIMITS,    JSON.stringify(this.spendingLimits))
      localStorage.setItem(STORAGE_KEY_CATEGORY_BUDGETS, JSON.stringify(this.categoryBudgets))
      localStorage.setItem(STORAGE_KEY_ENVELOPES, JSON.stringify(this.envelopes))
      localStorage.setItem(STORAGE_KEY_WISHLIST,  JSON.stringify(this.wishlist))
      localStorage.setItem(STORAGE_KEY_GOALS,     JSON.stringify(this.savingsGoals))
    },

    // â”€â”€â”€ Cards â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    addCard(card: Omit<Card, 'id'>): Card {
      const newCard = { ...card, id: generateId() }
      this.cards.push(newCard)
      this.saveToStorage()
      return newCard
    },

    updateCard(id: string, updates: Partial<Card>) {
      const idx = this.cards.findIndex(c => c.id === id)
      if (idx !== -1) {
        this.cards[idx] = { ...this.cards[idx], ...updates }
        this.saveToStorage()
      }
    },

    removeCard(id: string) {
      this.cards = this.cards.filter(c => c.id !== id)
      this.saveToStorage()
    },

    findOrCreateCard(name: string, person?: string): Card {
      const existing = this.cards.find(
        c => c.name.toLowerCase() === name.toLowerCase() && (c.person || '') === (person || '')
      )
      if (existing) return existing
      return this.addCard({ name, person })
    },

    syncLoanTemplatesState() {
      let changed = false

      for (const template of this.templates) {
        if (!isLoanTemplate(template)) continue

        if (hydrateLoanTemplate(template)) {
          changed = true
        }

        let highestInstallment = 0

        for (const month of Object.values(this.months)) {
          const expense = month.expenses.find(item => item.templateId === template.id)
          if (!expense) continue

          const snapshot = getLoanInstallmentSnapshot(template, month.year, month.month)
          if (!snapshot || snapshot.status !== 'active') continue

          if (expense.installmentCurrent !== snapshot.installmentCurrent) {
            expense.installmentCurrent = snapshot.installmentCurrent
            changed = true
          }

          if (expense.installmentTotal !== snapshot.installmentTotal) {
            expense.installmentTotal = snapshot.installmentTotal
            changed = true
          }

          highestInstallment = Math.max(highestInstallment, snapshot.installmentCurrent)
        }

        const baseRemaining = template.initialRemainingInstallments ?? template.totalInstallments!
        const remainingInstallments = highestInstallment > 0
          ? Math.max(template.totalInstallments! - highestInstallment, 0)
          : baseRemaining

        if (template.remainingInstallments !== remainingInstallments) {
          template.remainingInstallments = remainingInstallments
          changed = true
        }

        if (remainingInstallments === 0 && template.remainingBalance !== 0) {
          template.remainingBalance = 0
          changed = true
        }
      }

      return changed
    },

    expenseFromTemplate(template: FixedTemplate, year: number, month: number): Omit<Expense, 'id'> | null {
      if (!template.active) return null

      let installmentCurrent: number | undefined
      let installmentTotal: number | undefined

      if (isLoanTemplate(template)) {
        hydrateLoanTemplate(template)

        const snapshot = getLoanInstallmentSnapshot(template, year, month)
        if (!snapshot || snapshot.status === 'before') return null

        if (snapshot.status === 'after') {
          template.remainingInstallments = 0
          template.active = false
          return null
        }

        installmentCurrent = snapshot.installmentCurrent
        installmentTotal = snapshot.installmentTotal
      }

      return {
        name: template.name,
        amount: template.amount,
        category: template.category,
        paid: false,
        tags: resolveSuggestedExpenseTags({
          name: template.name,
          category: template.category,
          note: template.note || template.beneficiary || template.accountName || template.lenderName,
        }),
        person: template.person,
        cardId: template.cardId,
        lenderType: template.lenderType,
        lenderCardId: template.lenderCardId,
        lenderName: template.lenderName,
        templateId: template.id,
        installmentCurrent,
        installmentTotal,
      }
    },

    recurringVariableSuggestions(year: number, month: number) {
      return buildRecurringVariableSuggestions(Object.values(this.months), year, month)
    },

    // â”€â”€â”€ Months â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    createMonth(year: number, month: number, options?: boolean | CreateMonthOptions): MonthData {
      const normalizedOptions = normalizeCreateMonthOptions(options)
      const key = `${year}-${String(month).padStart(2, '0')}`
      if (this.months[key]) return this.months[key]

      const expenses: Expense[] = []

      if (normalizedOptions.pullTemplates) {
        for (const t of this.templates) {
          const expense = this.expenseFromTemplate(t, year, month)
          if (!expense) continue
          expenses.push({ ...expense, id: generateId() })
        }
      }

      const variableSuggestions = normalizedOptions.includeRecurringVariables
        ? this.recurringVariableSuggestions(year, month).filter(suggestion => (
          !expenses.some(expense =>
            expense.category === 'variable'
            && normalizeText(expense.name) === normalizeText(suggestion.name),
          )
        ))
        : []

      const monthData: MonthData = { key, year, month, expenses, variableSuggestions }
      this.months[key] = monthData
      this.syncLoanTemplatesState()
      this.saveToStorage()
      return monthData
    },

    deleteMonth(key: string) {
      delete this.months[key]
      this.syncLoanTemplatesState()
      this.saveToStorage()
    },

    duplicateMonth(sourceKey: string, targetYear: number, targetMonth: number, overwrite = false) {
      const src = this.months[sourceKey]
      if (!src) return
      const targetKey = `${targetYear}-${String(targetMonth).padStart(2, '0')}`
      if (this.months[targetKey] && !overwrite) return

      const expenses: Expense[] = src.expenses.map(e => ({
        ...e,
        id: generateId(),
        paid: false,
        paidAt: undefined,
        entries: e.entries?.map(en => ({ ...en, id: generateId() })),
      }))
      this.months[targetKey] = {
        key: targetKey,
        year: targetYear,
        month: targetMonth,
        expenses,
        incomeEntries: src.incomeEntries?.map(ie => ({ ...ie, id: generateId() })),
      }
      this.saveToStorage()
    },

    /** Duplica mes de origem para varios destinos de uma vez */
    duplicateMonthBatch(sourceKey: string, targets: { year: number; month: number }[]) {
      const src = this.months[sourceKey]
      if (!src) return
      for (const t of targets) {
        const targetKey = `${t.year}-${String(t.month).padStart(2, '0')}`
        const expenses: Expense[] = src.expenses.map(e => ({
          ...e,
          id: generateId(),
          paid: false,
          paidAt: undefined,
          entries: e.entries?.map(en => ({ ...en, id: generateId() })),
        }))
        this.months[targetKey] = {
          key: targetKey,
          year: t.year,
          month: t.month,
          expenses,
          incomeEntries: src.incomeEntries?.map(ie => ({ ...ie, id: generateId() })),
        }
      }
      this.saveToStorage()
    },

    /** Returns extra (non-template) data in a month for overwrite confirmation */
    monthExtraData(monthKey: string): { extraExpenses: Expense[]; incomeEntries: number; hasPaid: boolean } {
      const m = this.months[monthKey]
      if (!m) return { extraExpenses: [], incomeEntries: 0, hasPaid: false }
      const extraExpenses = m.expenses.filter(e => !e.templateId || e.entries?.length)
      const hasPaid = m.expenses.some(e => e.paid)
      return { extraExpenses, incomeEntries: m.incomeEntries?.length || 0, hasPaid }
    },

    // Sincroniza templates faltantes em um mÃªs jÃ¡ existente
    syncTemplates(monthKey: string) {
      const m = this.months[monthKey]
      if (!m || m.finalized) return

      const [y, mo] = monthKey.split('-').map(Number)
      const existingTemplateIds = new Set(m.expenses.map(e => e.templateId).filter(Boolean))

      for (const t of this.templates) {
        if (existingTemplateIds.has(t.id)) continue
        const expense = this.expenseFromTemplate(t, y, mo)
        if (!expense) continue
        m.expenses.push({ ...expense, id: generateId() })
      }
      this.syncLoanTemplatesState()
      this.saveToStorage()
    },

    toggleFinalized(monthKey: string) {
      const m = this.months[monthKey]
      if (!m) return
      m.finalized = !m.finalized
      this.saveToStorage()
    },

    // â”€â”€â”€ Expenses â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    addExpense(monthKey: string, expense: Omit<Expense, 'id'>) {
      const m = this.months[monthKey]
      if (!m) return
      const created = {
        ...expense,
        id: generateId(),
        paidAt: expense.paid ? (expense.paidAt || today()) : undefined,
        tags: expense.tags === undefined
          ? resolveSuggestedExpenseTags({
            name: expense.name,
            category: expense.category,
            note: expense.note,
          })
          : normalizeExpenseTags(expense.tags),
      }
      m.expenses.push(created)
      if (expense.category === 'variable' && m.variableSuggestions?.length) {
        m.variableSuggestions = m.variableSuggestions.filter(suggestion =>
          normalizeText(suggestion.name) !== normalizeText(expense.name),
        )
      }
      this.saveToStorage()
      return created
    },

    updateExpense(monthKey: string, id: string, updates: Partial<Expense>) {
      const m = this.months[monthKey]
      if (!m) return
      const idx = m.expenses.findIndex(e => e.id === id)
      if (idx !== -1) {
        const current = m.expenses[idx]
        const nextPaid = updates.paid ?? current.paid
        const nextPaidAt = nextPaid
          ? (updates.paidAt ?? (updates.paid === true && !current.paid ? today() : current.paidAt))
          : undefined
        const nextTags = updates.tags === undefined
          ? normalizeExpenseTags(current.tags)
          : normalizeExpenseTags(updates.tags)

        m.expenses[idx] = {
          ...current,
          ...updates,
          paid: nextPaid,
          paidAt: nextPaidAt,
          tags: nextTags,
        }
        this.saveToStorage()
      }
    },

    setExpenseTags(monthKey: string, id: string, tags: ExpenseTag[]) {
      const m = this.months[monthKey]
      if (!m) return
      const expense = m.expenses.find(item => item.id === id)
      if (!expense) return
      expense.tags = normalizeExpenseTags(tags)
      this.saveToStorage()
    },

    removeExpense(monthKey: string, id: string) {
      const m = this.months[monthKey]
      if (!m) return
      m.expenses = m.expenses.filter(e => e.id !== id)
      this.syncLoanTemplatesState()
      this.saveToStorage()
    },

    togglePaid(monthKey: string, id: string) {
      const m = this.months[monthKey]
      if (!m) return
      const exp = m.expenses.find(e => e.id === id)
      if (exp) {
        exp.paid = !exp.paid
        exp.paidAt = exp.paid ? today() : undefined
        this.saveToStorage()
      }
    },

    // Adiciona sub-lanÃ§amento em gasto variÃ¡vel (ex: +R$12 no Uber do mÃªs)
    addExpenseEntry(monthKey: string, expenseId: string, entry: Omit<ExpenseEntry, 'id'>) {
      const m = this.months[monthKey]
      if (!m) return
      const exp = m.expenses.find(e => e.id === expenseId)
      if (!exp) return
      if (!exp.entries) exp.entries = []
      const newEntry = { ...entry, id: generateId(), date: entry.date || today() }
      exp.entries.push(newEntry)
      // Recalcula o amount total como soma dos entries
      exp.amount = exp.entries.reduce((s, e) => s + e.amount, 0)
      this.saveToStorage()
    },

    removeExpenseEntry(monthKey: string, expenseId: string, entryId: string) {
      const m = this.months[monthKey]
      if (!m) return
      const exp = m.expenses.find(e => e.id === expenseId)
      if (!exp || !exp.entries) return
      exp.entries = exp.entries.filter(e => e.id !== entryId)
      exp.amount = exp.entries.reduce((s, e) => s + e.amount, 0)
      this.saveToStorage()
    },

    setIncome(monthKey: string, income: number) {
      const m = this.months[monthKey]
      if (!m) return
      m.income = income
      this.saveToStorage()
    },

    // â”€â”€â”€ Income entries per month â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    addIncomeEntry(monthKey: string, entry: Omit<IncomeEntry, 'id'>) {
      const m = this.months[monthKey]
      if (!m) return
      if (!m.incomeEntries) m.incomeEntries = []
      m.incomeEntries.push({ ...entry, id: generateId() })
      this.saveToStorage()
    },

    removeIncomeEntry(monthKey: string, entryId: string) {
      const m = this.months[monthKey]
      if (!m || !m.incomeEntries) return
      m.incomeEntries = m.incomeEntries.filter(e => e.id !== entryId)
      this.saveToStorage()
    },

    applyVariableSuggestion(monthKey: string, suggestionName: string) {
      const m = this.months[monthKey]
      if (!m || !m.variableSuggestions?.length) return

      const suggestion = m.variableSuggestions.find(item =>
        normalizeText(item.name) === normalizeText(suggestionName),
      )
      if (!suggestion) return

      const existing = m.expenses.find(expense =>
        expense.category === 'variable'
        && normalizeText(expense.name) === normalizeText(suggestion.name),
      )

      if (!existing) {
        m.expenses.push({
          id: generateId(),
          name: suggestion.name,
          amount: suggestion.suggestedAmount,
          category: 'variable',
          paid: false,
          tags: resolveSuggestedExpenseTags({
            name: suggestion.name,
            category: 'variable',
            note: `Sugestao historica baseada em ${suggestion.occurrences} mes(es)`,
          }),
          note: `Sugestao historica baseada em ${suggestion.occurrences} mes(es)`,
          entries: [{
            id: generateId(),
            amount: suggestion.suggestedAmount,
            note: 'Valor sugerido automaticamente',
            date: `${monthKey}-01`,
          }],
        })
      }

      m.variableSuggestions = m.variableSuggestions.filter(item =>
        normalizeText(item.name) !== normalizeText(suggestion.name),
      )
      this.saveToStorage()
    },

    dismissVariableSuggestion(monthKey: string, suggestionName: string) {
      const m = this.months[monthKey]
      if (!m || !m.variableSuggestions?.length) return
      m.variableSuggestions = m.variableSuggestions.filter(item =>
        normalizeText(item.name) !== normalizeText(suggestionName),
      )
      this.saveToStorage()
    },

    // â”€â”€â”€ Templates (saÃ­das fixas) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    addTemplate(template: Omit<FixedTemplate, 'id'>) {
      const newTemplate = { ...template, id: generateId() } as FixedTemplate
      hydrateLoanTemplate(newTemplate)
      this.templates.push(newTemplate)
      this.syncLoanTemplatesState()
      this.saveToStorage()
    },

    updateTemplate(id: string, updates: Partial<FixedTemplate>) {
      const idx = this.templates.findIndex(t => t.id === id)
      if (idx !== -1) {
        const nextTemplate = { ...this.templates[idx], ...updates }
        hydrateLoanTemplate(nextTemplate)
        this.templates[idx] = nextTemplate
        this.syncLoanTemplatesState()
        this.saveToStorage()
      }
    },

    removeTemplate(id: string) {
      this.templates = this.templates.filter(t => t.id !== id)
      this.syncLoanTemplatesState()
      this.saveToStorage()
    },

    toggleTemplate(id: string) {
      const t = this.templates.find(t => t.id === id)
      if (t) {
        t.active = !t.active
        this.saveToStorage()
      }
    },

    // â”€â”€â”€ Income templates (entradas fixas) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    addIncomeTemplate(template: Omit<IncomeTemplate, 'id'>) {
      this.incomeTemplates.push({ ...template, id: generateId() })
      this.saveToStorage()
    },

    updateIncomeTemplate(id: string, updates: Partial<IncomeTemplate>) {
      const idx = this.incomeTemplates.findIndex(t => t.id === id)
      if (idx !== -1) {
        this.incomeTemplates[idx] = { ...this.incomeTemplates[idx], ...updates }
        this.saveToStorage()
      }
    },

    removeIncomeTemplate(id: string) {
      this.incomeTemplates = this.incomeTemplates.filter(t => t.id !== id)
      this.saveToStorage()
    },

    toggleIncomeTemplate(id: string) {
      const t = this.incomeTemplates.find(t => t.id === id)
      if (t) {
        t.active = !t.active
        this.saveToStorage()
      }
    },

    // â”€â”€â”€ Spending limits â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    addSpendingLimit(limit: Omit<SpendingLimit, 'id'>) {
      this.spendingLimits.push({ ...limit, id: generateId() })
      this.saveToStorage()
    },

    updateSpendingLimit(id: string, updates: Partial<SpendingLimit>) {
      const idx = this.spendingLimits.findIndex(l => l.id === id)
      if (idx !== -1) {
        this.spendingLimits[idx] = { ...this.spendingLimits[idx], ...updates }
        this.saveToStorage()
      }
    },

    removeSpendingLimit(id: string) {
      this.spendingLimits = this.spendingLimits.filter(l => l.id !== id)
      this.saveToStorage()
    },

    // â”€â”€â”€ Category budgets â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    addCategoryBudget(budget: Omit<CategoryBudget, 'id'>) {
      this.categoryBudgets.push({ ...budget, id: generateId() })
      this.saveToStorage()
    },

    updateCategoryBudget(id: string, updates: Partial<CategoryBudget>) {
      const idx = this.categoryBudgets.findIndex(budget => budget.id === id)
      if (idx !== -1) {
        this.categoryBudgets[idx] = { ...this.categoryBudgets[idx], ...updates }
        this.saveToStorage()
      }
    },

    removeCategoryBudget(id: string) {
      this.categoryBudgets = this.categoryBudgets.filter(budget => budget.id !== id)
      this.saveToStorage()
    },

    // â”€â”€â”€ Envelopes â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    addEnvelope(envelope: Omit<Envelope, 'id'>) {
      this.envelopes.push({ ...envelope, id: generateId() })
      this.saveToStorage()
    },

    updateEnvelope(id: string, updates: Partial<Envelope>) {
      const idx = this.envelopes.findIndex(envelope => envelope.id === id)
      if (idx !== -1) {
        this.envelopes[idx] = { ...this.envelopes[idx], ...updates }
        this.saveToStorage()
      }
    },

    removeEnvelope(id: string) {
      this.envelopes = this.envelopes.filter(envelope => envelope.id !== id)
      this.saveToStorage()
    },

    // â”€â”€â”€ Wishlist â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    addWishlistItem(item: Omit<WishlistItem, 'id' | 'createdAt'>) {
      const now = new Date()
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
      this.wishlist.push({ ...item, id: generateId(), createdAt: monthKey })
      this.saveToStorage()
    },

    updateWishlistItem(id: string, updates: Partial<WishlistItem>) {
      const idx = this.wishlist.findIndex(i => i.id === id)
      if (idx !== -1) {
        this.wishlist[idx] = { ...this.wishlist[idx], ...updates }
        this.saveToStorage()
      }
    },

    removeWishlistItem(id: string) {
      this.wishlist = this.wishlist.filter(i => i.id !== id)
      this.saveToStorage()
    },

    // â”€â”€â”€ Savings goals â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    addSavingsGoal(goal: Omit<SavingsGoal, 'id'>) {
      this.savingsGoals.push({ ...goal, id: generateId() })
      this.saveToStorage()
    },

    updateSavingsGoal(id: string, updates: Partial<SavingsGoal>) {
      const idx = this.savingsGoals.findIndex(g => g.id === id)
      if (idx !== -1) {
        this.savingsGoals[idx] = { ...this.savingsGoals[idx], ...updates }
        this.saveToStorage()
      }
    },

    removeSavingsGoal(id: string) {
      this.savingsGoals = this.savingsGoals.filter(g => g.id !== id)
      this.saveToStorage()
    },

    allocateToGoalsProportionally(amount: number, goalIds?: string[]) {
      const safeAmount = roundCurrency(Math.max(amount, 0))
      if (safeAmount <= 0) return []

      const pendingGoals = this.savingsGoals
        .filter((goal) => {
          if (goal.currentAmount >= goal.targetAmount) return false
          if (!goalIds?.length) return true
          return goalIds.includes(goal.id)
        })

      if (!pendingGoals.length) return []

      const totalGap = pendingGoals.reduce((sum, goal) => sum + Math.max(goal.targetAmount - goal.currentAmount, 0), 0)
      const available = roundCurrency(Math.min(safeAmount, totalGap))
      if (available <= 0) return []

      let remainingAmount = available

      const allocations = pendingGoals.map((goal, index) => {
        const gap = roundCurrency(Math.max(goal.targetAmount - goal.currentAmount, 0))
        if (gap <= 0) {
          return { goalId: goal.id, amount: 0, remainingGap: 0 }
        }

        const isLast = index === pendingGoals.length - 1
        const proportional = totalGap > 0 ? roundCurrency((available * gap) / totalGap) : 0
        const allocated = isLast
          ? roundCurrency(Math.min(gap, remainingAmount))
          : roundCurrency(Math.min(gap, proportional, remainingAmount))

        goal.currentAmount = roundCurrency(goal.currentAmount + allocated)
        remainingAmount = roundCurrency(Math.max(remainingAmount - allocated, 0))

        return {
          goalId: goal.id,
          amount: allocated,
          remainingGap: roundCurrency(Math.max(goal.targetAmount - goal.currentAmount, 0)),
        }
      }).filter(item => item.amount > 0)

      if (allocations.length) {
        this.saveToStorage()
      }

      return allocations
    },
  },
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useFinanceStore, import.meta.hot))
}



