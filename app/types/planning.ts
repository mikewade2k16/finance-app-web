export type PlanningMonthState =
  | 'finalized'
  | 'settled'
  | 'partial'
  | 'pending'
  | 'planned'
  | 'projected'
  | 'empty'

export type PlanningStatTone = 'default' | 'success' | 'danger'

export type PlanningCategoryKey = 'cards' | 'fixed' | 'loans' | 'variable'

export interface PlanningCategorySegment {
  key: PlanningCategoryKey
  width: number
}

export interface PlanningMonthCardViewModel {
  key: string
  year: number
  month: number
  link: string
  monthShortLabel: string
  state: PlanningMonthState
  statusLabel: string
  hasData: boolean
  hasProjected: boolean
  isCurrent: boolean
  isFinalized: boolean
  totalExpense: number
  paidAmount: number
  actualIncome: number
  projectedIncome: number
  balance: number
  remaining: number
  footerLabel: string
  categorySegments: PlanningCategorySegment[]
  progressPercent: number
}

export interface PlanningYearProgressItem {
  key: string
  label: string
  state: PlanningMonthState
  isCurrent: boolean
}

export interface PlanningLegendItem {
  label: string
  state: PlanningMonthState
}
