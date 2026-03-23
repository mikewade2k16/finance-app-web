import type { ExpenseTag, Category } from '~/stores/finance'
import { useFinanceStore } from '~/stores/finance'
import { normalizeExpenseTags } from '~/stores/finance'
import { suggestExpenseTags } from '~/utils/expenseTags'

export type StatementSource = 'csv' | 'ofx'
export type StatementDirection = 'expense' | 'income'
export type StatementConfidence = 'high' | 'medium' | 'low'

export interface ParsedStatementTransaction {
  date?: string
  description: string
  amount: number
  source: StatementSource
  account?: string
  memo?: string
  rawType?: string
}

export interface StatementImportSuggestion {
  id: string
  date?: string
  monthKey: string
  description: string
  absoluteAmount: number
  direction: StatementDirection
  suggestedCategory?: Category
  templateId?: string
  tags: ExpenseTag[]
  confidence: StatementConfidence
  source: StatementSource
  account?: string
}

const FIXED_KEYWORDS = [
  'aluguel', 'condominio', 'energia', 'neoenergia', 'agua', 'sabesp',
  'internet', 'brisa', 'telecom', 'gas', 'ultragaz', 'seguro',
]

const CARD_KEYWORDS = ['nubank', 'digio', 'pan', 'inter', 'fatura', 'cartao', 'credito']
const LOAN_KEYWORDS = ['emprestimo', 'financiamento', 'parcela', 'credito pessoal']

function normalizeText(value: string | undefined) {
  return (value || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()
}

function monthKeyFromDate(date: string | undefined, fallback: string) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fallback
  return date.slice(0, 7)
}

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function prettifyDescription(value: string) {
  const cleaned = value.replace(/\s+/g, ' ').trim()
  if (!cleaned) return 'Lancamento importado'

  return cleaned
    .split(' ')
    .map((part) => part ? (part[0]!.toUpperCase() + part.slice(1).toLowerCase()) : part)
    .join(' ')
}

function generateImportId() {
  return Math.random().toString(36).slice(2, 10)
}

function parseAmount(value: string | undefined) {
  if (!value) return null
  const raw = value
    .replace(/[R$\s]/gi, '')
    .replace(/[^\d,.\-()]/g, '')
    .trim()

  if (!raw) return null

  const negative = raw.startsWith('-') || (raw.startsWith('(') && raw.endsWith(')'))
  const unsigned = raw.replace(/[()\-]/g, '')
  const lastComma = unsigned.lastIndexOf(',')
  const lastDot = unsigned.lastIndexOf('.')

  let normalized = unsigned

  if (lastComma > lastDot) {
    normalized = unsigned.replace(/\./g, '').replace(',', '.')
  } else if (lastDot > lastComma) {
    normalized = unsigned.replace(/,/g, '')
  } else if (unsigned.includes(',')) {
    normalized = unsigned.replace(/\./g, '').replace(',', '.')
  }

  const parsed = Number(normalized)
  if (Number.isNaN(parsed)) return null
  return roundCurrency(negative ? -parsed : parsed)
}

function parseDate(value: string | undefined) {
  if (!value) return undefined
  const raw = value.trim()
  if (!raw) return undefined

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw

  if (/^\d{8}$/.test(raw)) {
    return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`
  }

  const digits = raw.replace(/[^\d]/g, '')
  if (digits.length >= 8 && raw.includes('/')) {
    const [day, month, year] = raw.split(/[\/-]/)
    if (year?.length === 4) {
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
    }
  }

  if (/^\d{8,14}$/.test(digits)) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`
  }

  return undefined
}

function detectDelimiter(line: string) {
  const delimiters = [';', ',', '\t']
  return delimiters
    .map(delimiter => ({
      delimiter,
      score: line.split(delimiter).length,
    }))
    .sort((left, right) => right.score - left.score)[0]?.delimiter || ';'
}

function splitDelimitedLine(line: string, delimiter: string) {
  const result: string[] = []
  let current = ''
  let insideQuotes = false

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]

    if (char === '"') {
      insideQuotes = !insideQuotes
      continue
    }

    if (char === delimiter && !insideQuotes) {
      result.push(current)
      current = ''
      continue
    }

    current += char
  }

  result.push(current)
  return result.map(value => value.trim())
}

function findHeaderIndex(headers: string[], aliases: string[]) {
  return headers.findIndex((header) => aliases.includes(normalizeText(header)))
}

export function parseCsvStatement(text: string): ParsedStatementTransaction[] {
  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)

  if (lines.length < 2) return []

  const delimiter = detectDelimiter(lines[0]!)
  const headers = splitDelimitedLine(lines[0]!, delimiter)
  const normalizedHeaders = headers.map(header => normalizeText(header))

  const dateIndex = findHeaderIndex(normalizedHeaders, ['data', 'date', 'dt', 'data lancamento'])
  const descriptionIndex = findHeaderIndex(normalizedHeaders, ['descricao', 'description', 'historico', 'memo', 'nome'])
  const amountIndex = findHeaderIndex(normalizedHeaders, ['valor', 'amount', 'valor final'])
  const debitIndex = findHeaderIndex(normalizedHeaders, ['debito', 'debit', 'saida'])
  const creditIndex = findHeaderIndex(normalizedHeaders, ['credito', 'credit', 'entrada'])
  const accountIndex = findHeaderIndex(normalizedHeaders, ['conta', 'account'])
  const typeIndex = findHeaderIndex(normalizedHeaders, ['tipo', 'type'])

  const result: ParsedStatementTransaction[] = []

  for (const line of lines.slice(1)) {
    const columns = splitDelimitedLine(line, delimiter)
    const description = columns[descriptionIndex] || ''

    if (!description.trim()) continue

    const directAmount = amountIndex >= 0 ? parseAmount(columns[amountIndex]) : null
    const debitAmount = debitIndex >= 0 ? parseAmount(columns[debitIndex]) : null
    const creditAmount = creditIndex >= 0 ? parseAmount(columns[creditIndex]) : null

    let amount = directAmount
    if (amount == null && (debitAmount != null || creditAmount != null)) {
      amount = roundCurrency((creditAmount || 0) - Math.abs(debitAmount || 0))
    }

    if (amount == null || amount === 0) continue

    result.push({
      date: dateIndex >= 0 ? parseDate(columns[dateIndex]) : undefined,
      description: prettifyDescription(description),
      amount,
      source: 'csv',
      account: accountIndex >= 0 ? columns[accountIndex] : undefined,
      rawType: typeIndex >= 0 ? columns[typeIndex] : undefined,
    })
  }

  return result
}

function extractOfxField(block: string, tag: string) {
  const regex = new RegExp(`<${tag}>([^<\\r\\n]+)`, 'i')
  return block.match(regex)?.[1]?.trim()
}

export function parseOfxStatement(text: string): ParsedStatementTransaction[] {
  const blocks = text.split(/<STMTTRN>/i).slice(1)
  const account = extractOfxField(text, 'ACCTID')

  return blocks.map((block) => {
    const amount = parseAmount(extractOfxField(block, 'TRNAMT'))
    const name = extractOfxField(block, 'NAME') || extractOfxField(block, 'MEMO') || 'Lancamento OFX'

    if (amount == null || amount === 0) return null

    return {
      date: parseDate(extractOfxField(block, 'DTPOSTED')),
      description: prettifyDescription(name),
      amount,
      source: 'ofx' as const,
      account,
      memo: extractOfxField(block, 'MEMO'),
      rawType: extractOfxField(block, 'TRNTYPE'),
    }
  }).filter((item): item is ParsedStatementTransaction => !!item)
}

function detectCategory(description: string): Category {
  const normalized = normalizeText(description)

  if (CARD_KEYWORDS.some(keyword => normalized.includes(keyword))) return 'cards'
  if (LOAN_KEYWORDS.some(keyword => normalized.includes(keyword))) return 'loans'
  if (FIXED_KEYWORDS.some(keyword => normalized.includes(keyword))) return 'fixed'
  return 'variable'
}

function buildTemplateCandidates(store: ReturnType<typeof useFinanceStore>) {
  return store.templates.map((template) => ({
    templateId: template.id,
    category: template.category,
    tokens: [
      template.name,
      template.accountName,
      template.beneficiary,
      template.lenderName,
    ]
      .filter(Boolean)
      .map(value => normalizeText(value)),
  }))
}

function matchTemplateId(
  description: string,
  candidates: ReturnType<typeof buildTemplateCandidates>,
) {
  const normalized = normalizeText(description)
  const matches = candidates
    .map((candidate) => {
      const bestToken = candidate.tokens
        .filter(token => token && (normalized.includes(token) || token.includes(normalized)))
        .sort((left, right) => right.length - left.length)[0]

      if (!bestToken) return null

      return {
        templateId: candidate.templateId,
        category: candidate.category,
        score: bestToken.length,
      }
    })
    .filter((item): item is { templateId: string; category: Category; score: number } => !!item)
    .sort((left, right) => right.score - left.score)[0]

  return matches || null
}

export function buildStatementSuggestions(input: {
  transactions: ParsedStatementTransaction[]
  defaultMonthKey: string
}) {
  const store = useFinanceStore()
  const templateCandidates = buildTemplateCandidates(store)

  return input.transactions.map((transaction) => {
    const direction: StatementDirection = transaction.amount >= 0 ? 'income' : 'expense'
    const templateMatch = direction === 'expense'
      ? matchTemplateId(transaction.description, templateCandidates)
      : null
    const suggestedCategory = direction === 'expense'
      ? (templateMatch?.category || detectCategory(transaction.description))
      : undefined
    const tags = direction === 'expense'
      ? normalizeExpenseTags(suggestExpenseTags({
        name: transaction.description,
        category: suggestedCategory || 'variable',
        note: transaction.memo,
      })) || []
      : []

    const confidence: StatementConfidence = templateMatch
      ? 'high'
      : suggestedCategory && suggestedCategory !== 'variable'
        ? 'medium'
        : 'low'

    return {
      id: generateImportId(),
      date: transaction.date,
      monthKey: monthKeyFromDate(transaction.date, input.defaultMonthKey),
      description: transaction.description,
      absoluteAmount: roundCurrency(Math.abs(transaction.amount)),
      direction,
      suggestedCategory,
      templateId: templateMatch?.templateId,
      tags,
      confidence,
      source: transaction.source,
      account: transaction.account,
    } satisfies StatementImportSuggestion
  })
}

function mergeTags(...tagSets: Array<ExpenseTag[] | undefined>) {
  return normalizeExpenseTags(tagSets.flatMap(tags => tags || [])) || []
}

export function importStatementSuggestions(rows: StatementImportSuggestion[]) {
  const store = useFinanceStore()
  const summary = {
    importedIncome: 0,
    createdExpenses: 0,
    mergedExpenses: 0,
  }

  for (const row of rows) {
    const [year, month] = row.monthKey.split('-').map(Number)
    if (!year || !month) continue

    store.createMonth(year, month)
    const monthData = store.months[row.monthKey]
    if (!monthData) continue

    if (row.direction === 'income') {
      store.addIncomeEntry(row.monthKey, {
        name: row.description,
        amount: row.absoluteAmount,
        note: `Importado ${row.source.toUpperCase()}${row.account ? ` · ${row.account}` : ''}`,
      })
      summary.importedIncome += 1
      continue
    }

    const importedNote = `Importado ${row.source.toUpperCase()}${row.account ? ` · ${row.account}` : ''}`
    const existingTemplateExpense = row.templateId
      ? monthData.expenses.find(expense => expense.templateId === row.templateId)
      : undefined

    if (existingTemplateExpense) {
      store.updateExpense(row.monthKey, existingTemplateExpense.id, {
        amount: row.absoluteAmount,
        paid: true,
        paidAt: row.date,
        note: existingTemplateExpense.note || importedNote,
        tags: mergeTags(existingTemplateExpense.tags, row.tags),
      })
      summary.mergedExpenses += 1
      continue
    }

    if (row.suggestedCategory === 'variable') {
      const existingVariable = monthData.expenses.find(expense =>
        expense.category === 'variable'
        && normalizeText(expense.name) === normalizeText(row.description),
      )

      if (existingVariable) {
        store.addExpenseEntry(row.monthKey, existingVariable.id, {
          amount: row.absoluteAmount,
          note: importedNote,
          date: row.date,
        })
        store.updateExpense(row.monthKey, existingVariable.id, {
          paid: true,
          paidAt: row.date,
          tags: mergeTags(existingVariable.tags, row.tags),
        })
        summary.mergedExpenses += 1
        continue
      }

      const created = store.addExpense(row.monthKey, {
        name: row.description,
        amount: 0,
        category: 'variable',
        paid: true,
        paidAt: row.date,
        note: importedNote,
        tags: row.tags,
        entries: [],
      })

      if (created) {
        store.addExpenseEntry(row.monthKey, created.id, {
          amount: row.absoluteAmount,
          note: importedNote,
          date: row.date,
        })
        summary.createdExpenses += 1
      }

      continue
    }

    store.addExpense(row.monthKey, {
      name: row.description,
      amount: row.absoluteAmount,
      category: row.suggestedCategory || 'fixed',
      paid: true,
      paidAt: row.date,
      note: importedNote,
      tags: row.tags,
    })
    summary.createdExpenses += 1
  }

  return summary
}
