import type {
  CategoryBudget,
  Category,
  Envelope,
  Expense,
  ExpenseTag,
  FixedTemplate,
  IncomeEntry,
  LoanLenderType,
  SpendingLimit,
  WishlistItem,
} from '~/stores/finance'
import seedDataRaw from '~/data/seed-finance-large.json'
import { normalizeExpenseTags, useFinanceStore } from '~/stores/finance'
import { suggestExpenseTags } from '~/utils/expenseTags'

interface SeedMeta {
  name: string
  description: string
  range: {
    from: string
    to: string
  }
}

interface SeedCard {
  key: string
  name: string
  person?: string
  color?: string
  dueDay?: number
  closingDay?: number
}

interface SeedTemplate {
  name: string
  amount: number
  category: Category
  active: boolean
  dueDay?: number
  beneficiary?: string
  cardKey?: string
  person?: string
  accountName?: string
  lenderType?: LoanLenderType
  lenderCardKey?: string
  lenderName?: string
  totalInstallments?: number
  remainingInstallments?: number
  initialRemainingInstallments?: number
  startMonthKey?: string
  remainingBalance?: number
  monthlyInterestRate?: number
  note?: string
}

interface SeedIncomeTemplate {
  name: string
  amount: number
  person?: string
  active: boolean
  startMonthKey: string
  note?: string
}

interface SeedSpendingLimit {
  name: string
  amount: number
  category?: Category
  templateName?: string
  alertAt: number
}

interface SeedCategoryBudget {
  category: Category
  monthlyAmount: number
  active: boolean
  note?: string
}

interface SeedEnvelope {
  name: string
  monthlyAllocation: number
  category?: Category
  templateName?: string
  active: boolean
  note?: string
}

interface SeedWishlistItem {
  name: string
  estimatedPrice: number
  priority: WishlistItem['priority']
  notes?: string
  createdAt: string
  purchased?: boolean
}

interface SeedSavingsGoal {
  name: string
  targetAmount: number
  currentAmount: number
  targetDate?: string
  notes?: string
}

interface SeedTemplateExpense {
  templateName: string
  amount?: number
  paid?: boolean
  paidAt?: string
  note?: string
  tags?: ExpenseTag[]
}

interface SeedVariableExpense {
  name: string
  paid?: boolean
  paidAt?: string
  note?: string
  tags?: ExpenseTag[]
  entries: Array<{
    amount: number
    note?: string
    date?: string
  }>
}

interface SeedManualExpense {
  name: string
  amount: number
  category: Category
  paid?: boolean
  paidAt?: string
  person?: string
  note?: string
  tags?: ExpenseTag[]
  cardKey?: string
  lenderType?: LoanLenderType
  lenderCardKey?: string
  lenderName?: string
  installmentCurrent?: number
  installmentTotal?: number
}

interface SeedMonth {
  year: number
  month: number
  finalized?: boolean
  templateExpenses?: SeedTemplateExpense[]
  variableExpenses?: SeedVariableExpense[]
  manualExpenses?: SeedManualExpense[]
  incomeEntries?: Array<Omit<IncomeEntry, 'id'>>
}

interface FinanceSeedData {
  meta: SeedMeta
  cards: SeedCard[]
  templates: SeedTemplate[]
  incomeTemplates: SeedIncomeTemplate[]
  spendingLimits: SeedSpendingLimit[]
  categoryBudgets: SeedCategoryBudget[]
  envelopes: SeedEnvelope[]
  wishlist: SeedWishlistItem[]
  savingsGoals: SeedSavingsGoal[]
  months: SeedMonth[]
}

const seedData = seedDataRaw as FinanceSeedData

function generateId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

function monthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

function sumEntries(entries: Array<{ amount: number }>) {
  return entries.reduce((sum, entry) => sum + entry.amount, 0)
}

function resolveSeedTags(input: {
  tags?: ExpenseTag[]
  name: string
  category: Category
  note?: string
}) {
  if (input.tags) return normalizeExpenseTags(input.tags)
  return normalizeExpenseTags(suggestExpenseTags({
    name: input.name,
    category: input.category,
    note: input.note,
  }))
}

export function useSeedData() {
  const store = useFinanceStore()

  function seed() {
    clearAll()

    const cardIds: Record<string, string> = {}
    const templateIdsByName: Record<string, string> = {}

    for (const card of seedData.cards) {
      const created = store.addCard({
        name: card.name,
        person: card.person,
        color: card.color,
        dueDay: card.dueDay,
        closingDay: card.closingDay,
      })

      cardIds[card.key] = created.id
    }

    for (const template of seedData.templates) {
      const payload: Omit<FixedTemplate, 'id'> = {
        name: template.name,
        amount: template.amount,
        category: template.category,
        active: template.active,
        dueDay: template.dueDay,
        beneficiary: template.beneficiary,
        cardId: template.cardKey ? cardIds[template.cardKey] : undefined,
        person: template.person,
        accountName: template.accountName,
        lenderType: template.lenderType,
        lenderCardId: template.lenderCardKey ? cardIds[template.lenderCardKey] : undefined,
        lenderName: template.lenderName,
        totalInstallments: template.totalInstallments,
        remainingInstallments: template.remainingInstallments,
        initialRemainingInstallments: template.initialRemainingInstallments,
        startMonthKey: template.startMonthKey,
        remainingBalance: template.remainingBalance,
        monthlyInterestRate: template.monthlyInterestRate,
        note: template.note,
      }

      store.addTemplate(payload)
      const created = store.templates.at(-1)
      if (created) {
        templateIdsByName[created.name] = created.id
      }
    }

    for (const template of seedData.incomeTemplates) {
      store.addIncomeTemplate({
        name: template.name,
        amount: template.amount,
        person: template.person,
        active: template.active,
        startMonthKey: template.startMonthKey,
        note: template.note,
      })
    }

    for (const limit of seedData.spendingLimits) {
      const payload: Omit<SpendingLimit, 'id'> = {
        name: limit.name,
        amount: limit.amount,
        category: limit.category,
        templateId: limit.templateName ? templateIdsByName[limit.templateName] : undefined,
        alertAt: limit.alertAt,
      }

      store.addSpendingLimit(payload)
    }

    for (const budget of seedData.categoryBudgets || []) {
      const payload: Omit<CategoryBudget, 'id'> = {
        category: budget.category,
        monthlyAmount: budget.monthlyAmount,
        active: budget.active,
        note: budget.note,
      }

      store.addCategoryBudget(payload)
    }

    for (const envelope of seedData.envelopes || []) {
      const payload: Omit<Envelope, 'id'> = {
        name: envelope.name,
        monthlyAllocation: envelope.monthlyAllocation,
        category: envelope.category,
        templateId: envelope.templateName ? templateIdsByName[envelope.templateName] : undefined,
        active: envelope.active,
        note: envelope.note,
      }

      store.addEnvelope(payload)
    }

    for (const month of seedData.months) {
      const data = store.createMonth(month.year, month.month, {
        pullTemplates: true,
        includeRecurringVariables: false,
      })

      for (const templateExpense of month.templateExpenses || []) {
        const expense = data.expenses.find(item => item.name === templateExpense.templateName)
        if (!expense) continue

        if (templateExpense.amount != null) expense.amount = templateExpense.amount
        if (templateExpense.paid != null) expense.paid = templateExpense.paid
        if (templateExpense.paidAt) expense.paidAt = templateExpense.paidAt
        if (templateExpense.note) expense.note = templateExpense.note
        expense.tags = resolveSeedTags({
          tags: templateExpense.tags,
          name: expense.name,
          category: expense.category,
          note: templateExpense.note || expense.note,
        })
      }

      for (const variableExpense of month.variableExpenses || []) {
        const entries = variableExpense.entries.map(entry => ({
          id: generateId(),
          amount: entry.amount,
          note: entry.note,
          date: entry.date || `${monthKey(month.year, month.month)}-01`,
        }))

        const existing = data.expenses.find(item =>
          item.category === 'variable' && item.name === variableExpense.name,
        )

        if (existing) {
          existing.entries = entries
          existing.amount = sumEntries(entries)
          existing.paid = variableExpense.paid ?? existing.paid
          existing.paidAt = variableExpense.paidAt || existing.paidAt
          existing.note = variableExpense.note || existing.note
          existing.tags = resolveSeedTags({
            tags: variableExpense.tags,
            name: existing.name,
            category: existing.category,
            note: variableExpense.note || existing.note,
          })
          continue
        }

        data.expenses.push({
          id: generateId(),
          name: variableExpense.name,
          amount: sumEntries(entries),
          category: 'variable',
          paid: variableExpense.paid ?? false,
          paidAt: variableExpense.paidAt,
          note: variableExpense.note,
          tags: resolveSeedTags({
            tags: variableExpense.tags,
            name: variableExpense.name,
            category: 'variable',
            note: variableExpense.note,
          }),
          entries,
        })
      }

      for (const manualExpense of month.manualExpenses || []) {
        const expense: Expense = {
          id: generateId(),
          name: manualExpense.name,
          amount: manualExpense.amount,
          category: manualExpense.category,
          paid: manualExpense.paid ?? false,
          paidAt: manualExpense.paidAt,
          person: manualExpense.person,
          note: manualExpense.note,
          tags: resolveSeedTags({
            tags: manualExpense.tags,
            name: manualExpense.name,
            category: manualExpense.category,
            note: manualExpense.note,
          }),
          cardId: manualExpense.cardKey ? cardIds[manualExpense.cardKey] : undefined,
          lenderType: manualExpense.lenderType,
          lenderCardId: manualExpense.lenderCardKey ? cardIds[manualExpense.lenderCardKey] : undefined,
          lenderName: manualExpense.lenderName,
          installmentCurrent: manualExpense.installmentCurrent,
          installmentTotal: manualExpense.installmentTotal,
        }

        data.expenses.push(expense)
      }

      if (!data.incomeEntries) data.incomeEntries = []
      for (const entry of month.incomeEntries || []) {
        data.incomeEntries.push({
          ...entry,
          id: generateId(),
        })
      }

      data.finalized = !!month.finalized
    }

    store.wishlist = seedData.wishlist.map(item => ({
      id: generateId(),
      name: item.name,
      estimatedPrice: item.estimatedPrice,
      priority: item.priority,
      notes: item.notes,
      createdAt: item.createdAt,
      purchased: item.purchased,
    }))

    for (const goal of seedData.savingsGoals) {
      store.addSavingsGoal(goal)
    }

    store.syncLoanTemplatesState()
    store.saveToStorage()
  }

  function clearAll() {
    if (typeof localStorage === 'undefined') return
    const keys = [
      'finance_months', 'finance_templates', 'finance_cards',
      'finance_income_templates', 'finance_limits',
      'finance_category_budgets', 'finance_envelopes',
      'finance_wishlist', 'finance_goals',
    ]
    for (const key of keys) localStorage.removeItem(key)
    store.$reset()
  }

  return {
    clearAll,
    seed,
    seedMeta: seedData.meta,
  }
}
