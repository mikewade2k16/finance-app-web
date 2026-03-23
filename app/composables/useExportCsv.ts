import { useFinanceStore } from '~/stores/finance'

export function useExportCsv() {
  const store = useFinanceStore()

  function downloadCsv(filename: string, content: string) {
    const bom = '\uFEFF' // UTF-8 BOM for Excel compatibility
    const blob = new Blob([bom + content], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  function escapeCsv(val: string | number | boolean | undefined): string {
    const s = String(val ?? '')
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`
    }
    return s
  }

  function fmtNum(v: number): string {
    return v.toFixed(2).replace('.', ',')
  }

  function exportMonth(monthKey: string) {
    const m = store.months[monthKey]
    if (!m) return

    const summary = store.monthSummary(monthKey)
    const totalIncome = store.monthTotalIncome(monthKey)

    const rows: string[] = []
    rows.push('Categoria,Nome,Valor,Pago,Pessoa,Observacao')

    for (const e of m.expenses) {
      rows.push([
        escapeCsv(e.category),
        escapeCsv(e.name),
        fmtNum(e.amount),
        e.paid ? 'Sim' : 'Nao',
        escapeCsv(e.person || ''),
        escapeCsv(e.note || ''),
      ].join(','))
    }

    // Income entries
    if (m.incomeEntries && m.incomeEntries.length > 0) {
      rows.push('')
      rows.push('Tipo,Nome,Valor,Pessoa,Observacao')
      for (const ie of m.incomeEntries) {
        rows.push([
          'Entrada variavel',
          escapeCsv(ie.name),
          fmtNum(ie.amount),
          escapeCsv(ie.person || ''),
          escapeCsv(ie.note || ''),
        ].join(','))
      }
    }

    // Summary
    rows.push('')
    rows.push('Resumo')
    rows.push(`Total gastos,${fmtNum(summary.total)}`)
    rows.push(`Total pago,${fmtNum(summary.paid)}`)
    rows.push(`Falta pagar,${fmtNum(summary.remaining)}`)
    rows.push(`Total entradas,${fmtNum(totalIncome)}`)
    rows.push(`Saldo,${fmtNum(totalIncome - summary.total)}`)

    downloadCsv(`financeiro-${monthKey}.csv`, rows.join('\n'))
  }

  function exportPlanning(year: number) {
    const rows: string[] = []
    rows.push('Mes,Gastos,Pago,Falta,Entradas,Saldo,Status')

    const MONTH_NAMES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']

    let totalExpenses = 0
    let totalIncome = 0

    for (let m = 1; m <= 12; m++) {
      const key = `${year}-${String(m).padStart(2, '0')}`
      const hasData = !!store.months[key]
      const summary = store.monthSummary(key)
      const income = store.monthTotalIncome(key)
      const projected = !hasData ? store.monthProjected(key) : 0
      const expenses = hasData ? summary.total : projected
      const balance = income - expenses
      const status = hasData
        ? store.months[key]!.finalized ? 'Finalizado' : summary.remaining === 0 && summary.total > 0 ? 'Quitado' : 'Parcial'
        : projected > 0 ? 'Projetado' : 'Vazio'

      totalExpenses += expenses
      totalIncome += income

      rows.push([
        `${MONTH_NAMES[m - 1]} ${year}`,
        fmtNum(expenses),
        fmtNum(hasData ? summary.paid : 0),
        fmtNum(hasData ? summary.remaining : expenses),
        fmtNum(income),
        fmtNum(balance),
        status,
      ].join(','))
    }

    rows.push('')
    rows.push('Resumo anual')
    rows.push(`Total gastos,${fmtNum(totalExpenses)}`)
    rows.push(`Total entradas,${fmtNum(totalIncome)}`)
    rows.push(`Saldo anual,${fmtNum(totalIncome - totalExpenses)}`)

    downloadCsv(`planejamento-${year}.csv`, rows.join('\n'))
  }

  return { exportMonth, exportPlanning }
}
