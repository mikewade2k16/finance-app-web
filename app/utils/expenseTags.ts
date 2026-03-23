import type { Category, ExpenseTag } from '~/stores/finance'

export interface ExpenseTagMeta {
  id: ExpenseTag
  label: string
  colorVar: string
  toneClass: string
}

export const EXPENSE_TAG_META: Record<ExpenseTag, ExpenseTagMeta> = {
  essencial: {
    id: 'essencial',
    label: 'Essencial',
    colorVar: '--color-success',
    toneClass: 'soft-success',
  },
  lazer: {
    id: 'lazer',
    label: 'Lazer',
    colorVar: '--color-warning',
    toneClass: 'soft-warning',
  },
  pode_cortar: {
    id: 'pode_cortar',
    label: 'Pode cortar',
    colorVar: '--color-danger',
    toneClass: 'soft-danger',
  },
}

const ESSENTIAL_KEYWORDS = [
  'aluguel', 'condominio', 'energia', 'neoenergia', 'agua', 'sabesp',
  'internet', 'telecom', 'gas', 'ultragaz', 'mercado', 'farmacia',
  'combustivel', 'seguro', 'academia', 'pet', 'racao', 'ipva', 'mei',
  'exames', 'revisao', 'emprestimo', 'financiamento',
]

const LEISURE_KEYWORDS = [
  'delivery', 'ifood', 'lazer', 'cinema', 'bar', 'restaurante',
  'shopping', 'passeio', 'japones', 'pizza', 'hamburguer',
]

const CUTTABLE_KEYWORDS = [
  'delivery', 'ifood', 'bar', 'shopping', 'streaming', 'uber',
  'cinema', 'passeio', 'barzinho', 'lazer',
]

function normalizeTagText(value: string | undefined) {
  return (value || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase()
}

export function suggestExpenseTags(input: {
  name: string
  category: Category
  note?: string
}): ExpenseTag[] {
  const base = normalizeTagText(`${input.name} ${input.note || ''}`)
  const tags = new Set<ExpenseTag>()

  if (input.category === 'fixed' || input.category === 'loans') {
    tags.add('essencial')
  }

  if (input.category === 'cards') {
    if (LEISURE_KEYWORDS.some(keyword => base.includes(keyword))) {
      tags.add('lazer')
    }
    if (CUTTABLE_KEYWORDS.some(keyword => base.includes(keyword))) {
      tags.add('pode_cortar')
    }
  }

  if (ESSENTIAL_KEYWORDS.some(keyword => base.includes(keyword))) {
    tags.add('essencial')
  }

  if (LEISURE_KEYWORDS.some(keyword => base.includes(keyword))) {
    tags.add('lazer')
  }

  if (CUTTABLE_KEYWORDS.some(keyword => base.includes(keyword))) {
    tags.add('pode_cortar')
  }

  if (!tags.size && input.category === 'variable') {
    tags.add('pode_cortar')
  }

  return Array.from(tags)
}
