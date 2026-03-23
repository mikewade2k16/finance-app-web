export type DebtStrategy = 'minimum' | 'snowball' | 'avalanche'

export interface DebtLoanInput {
  id: string
  name: string
  monthlyPayment: number
  remainingBalance: number
  monthlyInterestRate: number
  lenderLabel?: string
}

export interface DebtPayoffPoint {
  monthIndex: number
  balance: number
  payment: number
  interest: number
  principal: number
}

export interface DebtPayoffSimulation {
  months: number
  totalInterest: number
  totalPaid: number
  finalBalance: number
  payoffMonthIndex: number | null
  unstable: boolean
  lumpSumApplied: number
  schedule: DebtPayoffPoint[]
}

export interface DebtTimelinePoint {
  monthIndex: number
  totalBalance: number
  balances: Record<string, number>
}

export interface DebtStrategySimulation {
  strategy: DebtStrategy
  months: number
  totalInterest: number
  totalPaid: number
  finalBalance: number
  unstable: boolean
  payoffOrder: string[]
  payoffMonths: Record<string, number | null>
  timeline: DebtTimelinePoint[]
}

interface MutableDebtState {
  id: string
  balance: number
  monthlyPayment: number
  monthlyRate: number
}

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function sanitizeCurrency(value: number | undefined) {
  if (value == null || Number.isNaN(Number(value))) return 0
  return roundCurrency(Math.max(Number(value), 0))
}

function monthlyRateFromPercent(value: number | undefined) {
  if (value == null || Number.isNaN(Number(value))) return 0
  return Math.max(Number(value), 0) / 100
}

function debtTargetSorter(strategy: DebtStrategy) {
  return (left: MutableDebtState, right: MutableDebtState) => {
    if (strategy === 'avalanche') {
      if (right.monthlyRate !== left.monthlyRate) return right.monthlyRate - left.monthlyRate
      if (left.balance !== right.balance) return left.balance - right.balance
      return right.monthlyPayment - left.monthlyPayment
    }

    if (left.balance !== right.balance) return left.balance - right.balance
    if (right.monthlyRate !== left.monthlyRate) return right.monthlyRate - left.monthlyRate
    return right.monthlyPayment - left.monthlyPayment
  }
}

function snapshotBalances(states: MutableDebtState[]) {
  const balances: Record<string, number> = {}

  for (const state of states) {
    balances[state.id] = roundCurrency(state.balance)
  }

  return balances
}

export function simulateDebtPayoff(
  loan: DebtLoanInput,
  options: {
    extraMonthly?: number
    lumpSum?: number
    maxMonths?: number
  } = {},
): DebtPayoffSimulation {
  const monthlyPayment = sanitizeCurrency(loan.monthlyPayment)
  const extraMonthly = sanitizeCurrency(options.extraMonthly)
  const monthlyRate = monthlyRateFromPercent(loan.monthlyInterestRate)
  const maxMonths = Math.max(options.maxMonths ?? 480, 1)

  let balance = sanitizeCurrency(loan.remainingBalance)
  const lumpSumApplied = Math.min(balance, sanitizeCurrency(options.lumpSum))
  balance = roundCurrency(balance - lumpSumApplied)

  if (balance <= 0) {
    return {
      months: 0,
      totalInterest: 0,
      totalPaid: roundCurrency(lumpSumApplied),
      finalBalance: 0,
      payoffMonthIndex: 0,
      unstable: false,
      lumpSumApplied: roundCurrency(lumpSumApplied),
      schedule: [],
    }
  }

  const schedule: DebtPayoffPoint[] = []
  let totalInterest = 0
  let totalPaid = roundCurrency(lumpSumApplied)
  let unstable = monthlyPayment + extraMonthly <= 0

  for (let monthIndex = 1; monthIndex <= maxMonths && balance > 0.009 && !unstable; monthIndex += 1) {
    const interest = roundCurrency(balance * monthlyRate)
    const amountDue = roundCurrency(balance + interest)
    const payment = roundCurrency(Math.min(amountDue, monthlyPayment + extraMonthly))

    if (payment <= 0) {
      unstable = true
      break
    }

    const principal = roundCurrency(Math.max(payment - interest, 0))
    balance = roundCurrency(Math.max(amountDue - payment, 0))

    totalInterest = roundCurrency(totalInterest + interest)
    totalPaid = roundCurrency(totalPaid + payment)

    schedule.push({
      monthIndex,
      balance,
      payment,
      interest,
      principal,
    })
  }

  if (balance > 0.009) {
    unstable = true
  } else {
    balance = 0
  }

  return {
    months: schedule.length,
    totalInterest,
    totalPaid,
    finalBalance: balance,
    payoffMonthIndex: schedule.at(-1)?.monthIndex ?? null,
    unstable,
    lumpSumApplied: roundCurrency(lumpSumApplied),
    schedule,
  }
}

export function simulateDebtStrategy(
  loans: DebtLoanInput[],
  options: {
    strategy?: DebtStrategy
    extraMonthly?: number
    maxMonths?: number
  } = {},
): DebtStrategySimulation {
  const strategy = options.strategy ?? 'minimum'
  const extraMonthly = sanitizeCurrency(options.extraMonthly)
  const maxMonths = Math.max(options.maxMonths ?? 480, 1)
  const states = loans
    .map<MutableDebtState>((loan) => ({
      id: loan.id,
      balance: sanitizeCurrency(loan.remainingBalance),
      monthlyPayment: sanitizeCurrency(loan.monthlyPayment),
      monthlyRate: monthlyRateFromPercent(loan.monthlyInterestRate),
    }))
    .filter(state => state.balance > 0)

  const payoffMonths: Record<string, number | null> = {}
  const payoffOrder: string[] = []

  for (const loan of loans) {
    payoffMonths[loan.id] = sanitizeCurrency(loan.remainingBalance) > 0 ? null : 0
  }

  const timeline: DebtTimelinePoint[] = [{
    monthIndex: 0,
    totalBalance: roundCurrency(states.reduce((sum, state) => sum + state.balance, 0)),
    balances: snapshotBalances(states),
  }]

  let totalInterest = 0
  let totalPaid = 0
  let rolledBudget = 0

  for (let monthIndex = 1; monthIndex <= maxMonths && states.some(state => state.balance > 0.009); monthIndex += 1) {
    for (const state of states) {
      if (state.balance <= 0.009) continue
      const interest = roundCurrency(state.balance * state.monthlyRate)
      state.balance = roundCurrency(state.balance + interest)
      totalInterest = roundCurrency(totalInterest + interest)
    }

    for (const state of states) {
      if (state.balance <= 0.009) continue
      const minimumPayment = roundCurrency(Math.min(state.balance, state.monthlyPayment))
      if (minimumPayment <= 0) continue
      state.balance = roundCurrency(Math.max(state.balance - minimumPayment, 0))
      totalPaid = roundCurrency(totalPaid + minimumPayment)
    }

    let extraPool = 0
    if (strategy !== 'minimum') {
      extraPool = roundCurrency(extraMonthly + rolledBudget)
    }

    while (extraPool > 0.009) {
      const targets = states
        .filter(state => state.balance > 0.009)
        .sort(debtTargetSorter(strategy))

      if (!targets.length) break

      const target = targets[0]!
      const extraPayment = roundCurrency(Math.min(target.balance, extraPool))
      target.balance = roundCurrency(Math.max(target.balance - extraPayment, 0))
      totalPaid = roundCurrency(totalPaid + extraPayment)
      extraPool = roundCurrency(Math.max(extraPool - extraPayment, 0))
    }

    for (const state of states) {
      if (state.balance <= 0.009) {
        state.balance = 0

        if (payoffMonths[state.id] == null) {
          payoffMonths[state.id] = monthIndex
          payoffOrder.push(state.id)

          if (strategy !== 'minimum') {
            rolledBudget = roundCurrency(rolledBudget + state.monthlyPayment)
          }
        }
      }
    }

    timeline.push({
      monthIndex,
      totalBalance: roundCurrency(states.reduce((sum, state) => sum + state.balance, 0)),
      balances: snapshotBalances(states),
    })
  }

  const finalBalance = roundCurrency(timeline.at(-1)?.totalBalance ?? 0)
  const unstable = finalBalance > 0.009

  return {
    strategy,
    months: unstable ? maxMonths : Math.max(timeline.length - 1, 0),
    totalInterest,
    totalPaid,
    finalBalance: unstable ? finalBalance : 0,
    unstable,
    payoffOrder,
    payoffMonths,
    timeline,
  }
}
