<script setup lang="ts">
import {
  getLoanInstallmentSnapshot,
  isLoanTemplate,
  monthKeyToNumber,
  type Card,
  type FixedTemplate,
} from '~/stores/finance'
import { useFinanceStore } from '~/stores/finance'

type EventTone = 'fixed' | 'cards' | 'loans'
type EventKind = 'due' | 'card-due' | 'card-close'
type AlertTone = 'danger' | 'warning' | 'success' | 'info'

interface CalendarEvent {
  id: string
  year: number
  month: number
  monthKey: string
  day: number
  title: string
  detail: string
  amount: number
  tone: EventTone
  kind: EventKind
  paid: boolean
  planned: boolean
  route: string
}

interface AlertItem {
  id: string
  tone: AlertTone
  label: string
  text: string
  route?: string
}

const store = useFinanceStore()

if (import.meta.client) {
  store.loadFromStorage()
}

const now = new Date()
const todayYear = now.getFullYear()
const todayMonth = now.getMonth() + 1
const todayDay = now.getDate()

const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const MONTH_NAMES_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const WEEKDAY_NAMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab']
const DAY_MS = 24 * 60 * 60 * 1000

function mkKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

function fmt(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function makeLocalDate(year: number, month: number, day: number) {
  return new Date(year, month - 1, day, 12)
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate()
}

function clampDay(day: number, year: number, month: number) {
  return Math.min(Math.max(day, 1), daysInMonth(year, month))
}

function addDays(date: Date, amount: number) {
  return new Date(date.getTime() + (amount * DAY_MS))
}

function diffInDays(target: Date, reference: Date) {
  return Math.round((target.getTime() - reference.getTime()) / DAY_MS)
}

function relativeDaysLabel(diff: number) {
  if (diff === 0) return 'hoje'
  if (diff === 1) return 'amanha'
  if (diff === -1) return 'ontem'
  if (diff > 1) return `em ${diff} dias`
  return `ha ${Math.abs(diff)} dias`
}

function dayLabel(date: Date) {
  return `${WEEKDAY_NAMES[date.getDay()]} ${String(date.getDate()).padStart(2, '0')}`
}

function cardLabel(card: Card) {
  return card.person ? `${card.name} (${card.person})` : card.name
}

function templateDetail(template: FixedTemplate, snapshot: ReturnType<typeof getLoanInstallmentSnapshot>) {
  if (template.category === 'fixed') {
    return template.beneficiary ? `Recebe ${template.beneficiary}` : 'Conta fixa'
  }

  if (template.category === 'loans') {
    const lender = template.lenderName || 'Emprestimo'

    if (snapshot?.status === 'active') {
      return `${lender} · parcela ${snapshot.installmentCurrent}/${snapshot.installmentTotal}`
    }

    return lender
  }

  return template.name
}

function monthLabel(year: number, month: number) {
  return `${MONTH_NAMES[month - 1]} ${year}`
}

function eventToneClass(event: CalendarEvent) {
  if (event.kind === 'card-close') return 'soft-warning'
  if (event.tone === 'fixed') return 'soft-fixed'
  if (event.tone === 'loans') return 'soft-loans'
  return 'soft-cards'
}

function alertToneClass(tone: AlertTone) {
  if (tone === 'danger') return 'soft-danger'
  if (tone === 'warning') return 'soft-warning'
  if (tone === 'success') return 'soft-success'
  return 'soft-accent'
}

function agendaCardClass(outsideSelectedMonth: boolean) {
  return outsideSelectedMonth ? 'soft-muted-strong' : 'surface-panel'
}

function monthCellClass(day: number | null, isToday: boolean) {
  if (day == null) return 'soft-muted'
  if (isToday) return 'soft-accent-subtle'
  return 's-surface border s-border'
}

function statusLabel(event: CalendarEvent) {
  if (event.kind === 'card-close') return 'Fecha'
  if (event.planned) return 'Previsto'
  if (event.paid) return 'Pago'
  return 'Em aberto'
}

function prevMonth(year: number, month: number) {
  if (month === 1) return { year: year - 1, month: 12 }
  return { year, month: month - 1 }
}

function nextMonth(year: number, month: number) {
  if (month === 12) return { year: year + 1, month: 1 }
  return { year, month: month + 1 }
}

const calendarKey = computed(() => mkKey(todayYear, todayMonth))

const logicalCurrentMonth = computed(() => {
  const calendarData = store.months[calendarKey.value]

  if (calendarData?.finalized) {
    return nextMonth(todayYear, todayMonth)
  }

  return { year: todayYear, month: todayMonth }
})

const selectedYear = ref(logicalCurrentMonth.value.year)
const selectedMonth = ref(logicalCurrentMonth.value.month)

watch(logicalCurrentMonth, (value) => {
  if (selectedYear.value === todayYear && selectedMonth.value === todayMonth && store.months[calendarKey.value]?.finalized) {
    selectedYear.value = value.year
    selectedMonth.value = value.month
  }
})

const selectedKey = computed(() => mkKey(selectedYear.value, selectedMonth.value))
const selectedData = computed(() => store.months[selectedKey.value])
const selectedSummary = computed(() => store.monthSummary(selectedKey.value))
const isSelectedCalendarMonth = computed(() => selectedYear.value === todayYear && selectedMonth.value === todayMonth)
const isSelectedLogicalMonth = computed(() =>
  selectedYear.value === logicalCurrentMonth.value.year && selectedMonth.value === logicalCurrentMonth.value.month
)

function buildMonthEvents(year: number, month: number): CalendarEvent[] {
  const key = mkKey(year, month)
  const monthData = store.months[key]
  const route = `/month/${year}/${month}`
  const result: CalendarEvent[] = []

  for (const template of store.templates) {
    if (!template.active || !template.dueDay) continue

    let snapshot: ReturnType<typeof getLoanInstallmentSnapshot> = null

    if (isLoanTemplate(template)) {
      snapshot = getLoanInstallmentSnapshot(template, year, month)
      if (!snapshot || snapshot.status !== 'active') continue
    }

    const expense = monthData?.expenses.find(item => item.templateId === template.id)

    result.push({
      id: `template-${template.id}-${key}`,
      year,
      month,
      monthKey: key,
      day: clampDay(template.dueDay, year, month),
      title: template.name,
      detail: templateDetail(template, snapshot),
      amount: expense?.amount ?? template.amount,
      tone: template.category === 'loans' ? 'loans' : template.category === 'cards' ? 'cards' : 'fixed',
      kind: 'due',
      paid: !!expense?.paid,
      planned: !monthData,
      route,
    })
  }

  for (const card of store.cards) {
    const cardExpenses = monthData
      ? monthData.expenses.filter(expense => expense.category === 'cards' && expense.cardId === card.id)
      : []

    const actualAmount = cardExpenses.reduce((sum, expense) => sum + expense.amount, 0)
    const projectedAmount = store.templates
      .filter(template => template.active && template.category === 'cards' && template.cardId === card.id)
      .reduce((sum, template) => sum + template.amount, 0)
    const amount = monthData ? actualAmount : projectedAmount

    if (amount <= 0) continue

    if (card.closingDay) {
      result.push({
        id: `card-close-${card.id}-${key}`,
        year,
        month,
        monthKey: key,
        day: clampDay(card.closingDay, year, month),
        title: cardLabel(card),
        detail: 'Fechamento da fatura',
        amount,
        tone: 'cards',
        kind: 'card-close',
        paid: false,
        planned: !monthData,
        route,
      })
    }

    if (card.dueDay) {
      result.push({
        id: `card-due-${card.id}-${key}`,
        year,
        month,
        monthKey: key,
        day: clampDay(card.dueDay, year, month),
        title: cardLabel(card),
        detail: 'Vencimento da fatura',
        amount,
        tone: 'cards',
        kind: 'card-due',
        paid: cardExpenses.length > 0 ? cardExpenses.every(expense => expense.paid) : false,
        planned: !monthData,
        route,
      })
    }
  }

  return result.sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day
    if (a.kind === b.kind) return a.title.localeCompare(b.title)
    if (a.kind === 'card-close') return -1
    if (b.kind === 'card-close') return 1
    return a.title.localeCompare(b.title)
  })
}

const selectedMonthEvents = computed(() => buildMonthEvents(selectedYear.value, selectedMonth.value))

const eventsByDay = computed(() => {
  const map = new Map<number, CalendarEvent[]>()

  for (const event of selectedMonthEvents.value) {
    if (!map.has(event.day)) map.set(event.day, [])
    map.get(event.day)!.push(event)
  }

  return map
})

const monthGrid = computed(() => {
  const firstWeekday = new Date(selectedYear.value, selectedMonth.value - 1, 1).getDay()
  const totalDays = daysInMonth(selectedYear.value, selectedMonth.value)
  const cells: Array<{ key: string; day: number | null; events: CalendarEvent[]; isToday: boolean }> = []

  for (let index = 0; index < firstWeekday; index++) {
    cells.push({ key: `empty-start-${index}`, day: null, events: [], isToday: false })
  }

  for (let day = 1; day <= totalDays; day++) {
    cells.push({
      key: `day-${day}`,
      day,
      events: eventsByDay.value.get(day) || [],
      isToday: isSelectedCalendarMonth.value && day === todayDay,
    })
  }

  while (cells.length % 7 !== 0) {
    cells.push({ key: `empty-end-${cells.length}`, day: null, events: [], isToday: false })
  }

  return cells
})

const referenceDate = computed(() => {
  if (isSelectedCalendarMonth.value) {
    return makeLocalDate(todayYear, todayMonth, todayDay)
  }

  return makeLocalDate(selectedYear.value, selectedMonth.value, 1)
})

const agendaItems = computed(() => {
  const cache = new Map<string, CalendarEvent[]>()

  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(referenceDate.value, index)
    const year = date.getFullYear()
    const month = date.getMonth() + 1
    const day = date.getDate()
    const key = mkKey(year, month)

    if (!cache.has(key)) {
      cache.set(key, buildMonthEvents(year, month))
    }

    return {
      key: `${key}-${day}`,
      date,
      label: dayLabel(date),
      outsideSelectedMonth: year !== selectedYear.value || month !== selectedMonth.value,
      events: cache.get(key)!.filter(event => event.day === day),
    }
  })
})

const agendaEvents = computed(() =>
  agendaItems.value.flatMap(item =>
    item.events.map(event => ({
      ...event,
      diff: diffInDays(makeLocalDate(event.year, event.month, event.day), referenceDate.value),
    }))
  )
)

const overdueEvents = computed(() => {
  if (!selectedData.value || !isSelectedCalendarMonth.value) return []

  return selectedMonthEvents.value
    .filter(event => event.kind !== 'card-close' && !event.paid && !event.planned)
    .map(event => ({
      ...event,
      diff: diffInDays(makeLocalDate(event.year, event.month, event.day), referenceDate.value),
    }))
    .filter(event => event.diff < 0)
    .sort((a, b) => a.diff - b.diff)
})

const goalAlerts = computed<AlertItem[]>(() => {
  const milestones = [100, 75, 50]

  return store.savingsGoals
    .map(goal => {
      const pct = goal.targetAmount > 0 ? Math.round((goal.currentAmount / goal.targetAmount) * 100) : 0
      const milestone = milestones.find(value => pct >= value)

      if (!milestone) return null

      return {
        id: `goal-${goal.id}`,
        tone: milestone >= 100 ? 'success' : 'info',
        label: 'Meta',
        text: milestone >= 100
          ? `${goal.name} foi concluida com ${pct}% do alvo.`
          : `${goal.name} atingiu ${milestone}% do objetivo (${fmt(goal.currentAmount)} de ${fmt(goal.targetAmount)}).`,
        route: '/goals',
      } satisfies AlertItem
    })
    .filter(Boolean) as AlertItem[]
})

const installmentAlerts = computed<AlertItem[]>(() =>
  store.templates
    .filter(template => template.active && isLoanTemplate(template))
    .map(template => {
      const snapshot = getLoanInstallmentSnapshot(template, selectedYear.value, selectedMonth.value)

      if (!snapshot || snapshot.status !== 'active') return null

      const installmentsLeft = snapshot.installmentTotal - snapshot.installmentCurrent + 1
      if (installmentsLeft > 3) return null

      const lender = template.lenderName ? ` (${template.lenderName})` : ''

      return {
        id: `loan-${template.id}-${selectedKey.value}`,
        tone: installmentsLeft === 1 ? 'success' : 'warning',
        label: 'Parcela',
        text: installmentsLeft === 1
          ? `${template.name}${lender} entra na ultima parcela neste mes.`
          : `${template.name}${lender}: faltam ${installmentsLeft} parcelas.`,
        route: `/month/${selectedYear.value}/${selectedMonth.value}`,
      } satisfies AlertItem
    })
    .filter(Boolean) as AlertItem[]
)

const variableBudgetAlert = computed<AlertItem | null>(() => {
  if (!selectedData.value) return null

  const currentNumber = monthKeyToNumber(selectedKey.value)
  if (!currentNumber) return null

  const previousMonths = Object.values(store.months)
    .filter(month => {
      const monthNumber = monthKeyToNumber(month.key)
      return monthNumber != null && monthNumber < currentNumber
    })
    .sort((a, b) => (monthKeyToNumber(b.key) || 0) - (monthKeyToNumber(a.key) || 0))
    .slice(0, 3)

  if (previousMonths.length < 3) return null

  const currentVariable = store.categorySpent(selectedKey.value, 'variable')
  const average = previousMonths.reduce((sum, month) => sum + store.categorySpent(month.key, 'variable'), 0) / previousMonths.length

  if (currentVariable <= average || currentVariable <= 0) return null

  return {
    id: `budget-${selectedKey.value}`,
    tone: currentVariable >= average * 1.25 ? 'danger' : 'warning',
    label: 'Orcamento',
    text: `Variaveis em ${fmt(currentVariable)}. Isso ja supera a media dos ultimos 3 meses (${fmt(average)}).`,
    route: `/month/${selectedYear.value}/${selectedMonth.value}`,
  }
})

const alertItems = computed<AlertItem[]>(() => {
  const items: AlertItem[] = []

  for (const event of overdueEvents.value.slice(0, 4)) {
    items.push({
      id: `overdue-${event.id}`,
      tone: 'danger',
      label: 'Vencido',
      text: `${event.title} venceu ${relativeDaysLabel(event.diff)}${event.amount > 0 ? ` · ${fmt(event.amount)}` : ''}.`,
      route: event.route,
    })
  }

  for (const event of agendaEvents.value.filter(event => event.kind === 'card-close' && event.diff >= 0 && event.diff <= 1).slice(0, 4)) {
    if (event.diff === 0) {
      items.push({
        id: `context-${event.id}`,
        tone: 'warning',
        label: 'Contexto',
        text: `Hoje e dia ${event.day}. ${event.title} fecha hoje. Acumulado: ${fmt(event.amount)}.`,
        route: event.route,
      })
      continue
    }

    items.push({
      id: `close-${event.id}`,
      tone: 'warning',
      label: 'Fatura',
      text: `${event.title} fecha ${relativeDaysLabel(event.diff)} · ${fmt(event.amount)} acumulados.`,
      route: event.route,
    })
  }

  for (const event of agendaEvents.value.filter(event => event.kind !== 'card-close' && !event.paid && event.diff >= 0 && event.diff <= 3).slice(0, 5)) {
    items.push({
      id: `due-${event.id}`,
      tone: event.diff === 0 ? 'danger' : 'warning',
      label: event.kind === 'card-due' ? 'Fatura' : 'Vencimento',
      text: `${event.title} vence ${relativeDaysLabel(event.diff)}${event.amount > 0 ? ` · ${fmt(event.amount)}` : ''}.`,
      route: event.route,
    })
  }

  if (variableBudgetAlert.value) {
    items.push(variableBudgetAlert.value)
  }

  items.push(...goalAlerts.value)
  items.push(...installmentAlerts.value)

  return items
})

const monthStats = computed(() => {
  const payableEvents = selectedMonthEvents.value.filter(event => event.kind !== 'card-close')
  const openAmount = payableEvents
    .filter(event => !event.paid)
    .reduce((sum, event) => sum + event.amount, 0)

  return {
    dueCount: payableEvents.length,
    closingCount: selectedMonthEvents.value.filter(event => event.kind === 'card-close').length,
    openAmount,
    alertCount: alertItems.value.length,
  }
})

const monthStatus = computed(() => {
  if (selectedData.value?.finalized) {
    return {
      label: 'Mes finalizado',
      note: 'Os vencimentos continuam visiveis para consulta historica.',
      toneClass: 'soft-success',
    }
  }

  if (selectedData.value) {
    return {
      label: 'Mes com dados reais',
      note: 'Eventos e valores estao sendo lidos do mes que ja existe no store.',
      toneClass: 'soft-accent',
    }
  }

  if (selectedMonthEvents.value.length > 0) {
    return {
      label: 'Mes projetado',
      note: 'Eventos futuros estao vindo dos templates ativos e dos dias de fatura dos cartoes.',
      toneClass: 'soft-warning',
    }
  }

  return {
    label: 'Sem eventos',
    note: 'Nao ha templates ativos ou faturas configuradas para este mes.',
    toneClass: 'soft-muted',
  }
})

function selectTodayLogicalMonth() {
  selectedYear.value = logicalCurrentMonth.value.year
  selectedMonth.value = logicalCurrentMonth.value.month
}

function goPrevMonth() {
  const previous = prevMonth(selectedYear.value, selectedMonth.value)
  selectedYear.value = previous.year
  selectedMonth.value = previous.month
}

function goNextMonth() {
  const next = nextMonth(selectedYear.value, selectedMonth.value)
  selectedYear.value = next.year
  selectedMonth.value = next.month
}
</script>

<template>
  <div class="calendar">
    <div class="calendar_header">
      <div class="calendar_intro">
        <div class="calendar_intro_row">
          <h1 class="calendar_title text-2xl font-bold s-text">Calendario financeiro</h1>
          <span
            class="calendar_status inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold"
            :class="monthStatus.toneClass"
          >{{ monthStatus.label }}</span>
          <span
            v-if="isSelectedLogicalMonth"
            class="calendar_status calendar_status_current inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold soft-accent"
          >Atual logico</span>
        </div>
        <p class="calendar_note s-muted text-sm">{{ monthStatus.note }}</p>
      </div>

      <div class="calendar_toolbar">
        <button @click="selectTodayLogicalMonth" class="calendar_button calendar_button_jump btn-ghost text-sm">Ir para o atual</button>
        <div class="calendar_controls s-surface border s-border">
          <button @click="goPrevMonth" class="calendar_button calendar_button_nav btn-ghost p-1.5" title="Mes anterior">
            <svg class="calendar_button_icon w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div class="calendar_controls_label">
            <p class="calendar_controls_title font-semibold s-text">{{ monthLabel(selectedYear, selectedMonth) }}</p>
            <p class="calendar_controls_note text-xs s-faint">
              Referencia da agenda:
              {{ isSelectedCalendarMonth ? `hoje, ${String(todayDay).padStart(2, '0')}/${String(todayMonth).padStart(2, '0')}` : 'inicio do mes' }}
            </p>
          </div>
          <button @click="goNextMonth" class="calendar_button calendar_button_nav btn-ghost p-1.5" title="Proximo mes">
            <svg class="calendar_button_icon w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <div class="calendar_stats">
      <div class="calendar_stat card">
        <p class="calendar_stat_label text-xs s-muted">Contas no mes</p>
        <p class="calendar_stat_value font-mono text-2xl font-bold s-text">{{ monthStats.dueCount }}</p>
        <p class="calendar_stat_note text-xs s-faint">vencimentos mapeados</p>
      </div>
      <div class="calendar_stat card">
        <p class="calendar_stat_label text-xs s-muted">Fechamentos</p>
        <p class="calendar_stat_value font-mono text-2xl font-bold s-warning">{{ monthStats.closingCount }}</p>
        <p class="calendar_stat_note text-xs s-faint">dias de fechamento de fatura</p>
      </div>
      <div class="calendar_stat card">
        <p class="calendar_stat_label text-xs s-muted">Em aberto</p>
        <p class="calendar_stat_value font-mono text-2xl font-bold s-danger">{{ fmt(monthStats.openAmount) }}</p>
        <p class="calendar_stat_note text-xs s-faint">
          <template v-if="selectedData">{{ fmt(selectedSummary.remaining) }} ainda nao pago no mes</template>
          <template v-else>baseado nos templates ativos</template>
        </p>
      </div>
      <div class="calendar_stat card">
        <p class="calendar_stat_label text-xs s-muted">Alertas ativos</p>
        <p class="calendar_stat_value font-mono text-2xl font-bold" :class="alertItems.length > 0 ? 's-accent' : 's-text'">
          {{ monthStats.alertCount }}
        </p>
        <p class="calendar_stat_note text-xs s-faint">vencimento, fatura, meta e parcela</p>
      </div>
    </div>

    <div class="calendar_month card">
      <div class="calendar_section_header">
        <div class="calendar_section_intro">
          <h2 class="calendar_section_title font-semibold s-text">Calendario do mes</h2>
          <p class="calendar_section_note text-xs s-faint">Cada dia mostra contas com vencimento ou fechamento de fatura.</p>
        </div>
        <div class="calendar_legend text-xs">
          <span class="calendar_legend_item inline-flex items-center gap-1 rounded-full px-2 py-1 soft-fixed">
            <span class="calendar_legend_dot w-2 h-2 rounded-full dot-fixed" />
            Fixos
          </span>
          <span class="calendar_legend_item inline-flex items-center gap-1 rounded-full px-2 py-1 soft-cards">
            <span class="calendar_legend_dot w-2 h-2 rounded-full dot-cards" />
            Faturas
          </span>
          <span class="calendar_legend_item inline-flex items-center gap-1 rounded-full px-2 py-1 soft-warning">
            <span class="calendar_legend_dot w-2 h-2 rounded-full dot-warning" />
            Fechamento
          </span>
          <span class="calendar_legend_item inline-flex items-center gap-1 rounded-full px-2 py-1 soft-loans">
            <span class="calendar_legend_dot w-2 h-2 rounded-full dot-loans" />
            Parcelas
          </span>
        </div>
      </div>

      <div class="calendar_grid_scroll">
        <div class="calendar_grid">
          <div
            v-for="weekday in WEEKDAY_NAMES"
            :key="weekday"
            class="calendar_weekday rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wide s-muted surface-panel"
          >
            {{ weekday }}
          </div>

          <div
            v-for="cell in monthGrid"
            :key="cell.key"
            class="calendar_day rounded-xl p-2.5"
            :class="monthCellClass(cell.day, cell.isToday)"
          >
            <template v-if="cell.day != null">
              <div class="calendar_day_header">
                <span class="calendar_day_number text-sm font-semibold s-text">{{ String(cell.day).padStart(2, '0') }}</span>
                <span v-if="cell.events.length > 0" class="calendar_day_count text-xs s-faint">
                  {{ cell.events.length }} item{{ cell.events.length !== 1 ? 's' : '' }}
                </span>
              </div>

              <div v-if="cell.events.length > 0" class="calendar_day_events">
                <NuxtLink
                  v-for="event in cell.events.slice(0, 3)"
                  :key="event.id"
                  :to="event.route"
                  class="calendar_event block rounded-lg px-2 py-1.5 transition-colors hover:s-border-2"
                  :class="eventToneClass(event)"
                >
                  <div class="calendar_event_header">
                    <div class="calendar_event_body">
                      <p class="calendar_event_title text-xs font-semibold truncate">{{ event.title }}</p>
                      <p class="calendar_event_detail text-[11px] opacity-80 truncate">{{ event.detail }}</p>
                    </div>
                    <span class="calendar_event_status text-[11px] font-semibold">{{ statusLabel(event) }}</span>
                  </div>
                </NuxtLink>

                <div v-if="cell.events.length > 3" class="calendar_day_more text-[11px] s-faint">
                  +{{ cell.events.length - 3 }} evento{{ cell.events.length - 3 !== 1 ? 's' : '' }}
                </div>
              </div>

              <div v-else class="calendar_day_empty text-xs s-faint">Sem eventos.</div>
            </template>
          </div>
        </div>
      </div>
    </div>

    <div class="calendar_panels">
      <div class="calendar_agenda card">
        <div class="calendar_section_header">
          <div class="calendar_section_intro">
            <h2 class="calendar_section_title font-semibold s-text">Agenda semanal</h2>
            <p class="calendar_section_note text-xs s-faint">
              {{ isSelectedCalendarMonth ? 'Proximos 7 dias a partir de hoje.' : 'Primeiros 7 dias do mes selecionado.' }}
            </p>
          </div>
          <NuxtLink :to="`/month/${selectedYear}/${selectedMonth}`" class="calendar_open_link text-xs s-faint hover:s-text">
            Abrir mes
          </NuxtLink>
        </div>

        <div class="calendar_agenda_list">
          <div
            v-for="item in agendaItems"
            :key="item.key"
            class="calendar_agenda_item rounded-xl p-3"
            :class="agendaCardClass(item.outsideSelectedMonth)"
          >
            <div class="calendar_agenda_item_header">
              <div class="calendar_agenda_meta">
                <p class="calendar_agenda_day text-sm font-semibold s-text">{{ item.label }}</p>
                <p class="calendar_agenda_month text-xs s-faint">{{ MONTH_NAMES_SHORT[item.date.getMonth()] }} {{ item.date.getFullYear() }}</p>
              </div>
              <span class="calendar_agenda_count text-xs s-faint">
                {{ item.events.length }} evento{{ item.events.length !== 1 ? 's' : '' }}
              </span>
            </div>

            <div v-if="item.events.length > 0" class="calendar_agenda_events">
              <NuxtLink
                v-for="event in item.events"
                :key="event.id"
                :to="event.route"
                class="calendar_event calendar_agenda_event block rounded-lg px-2.5 py-2 transition-colors hover:s-border-2"
                :class="eventToneClass(event)"
              >
                <div class="calendar_agenda_event_header">
                  <div class="calendar_agenda_event_body">
                    <p class="calendar_agenda_event_title text-sm font-semibold">{{ event.title }}</p>
                    <p class="calendar_agenda_event_detail text-xs opacity-80">{{ event.detail }}</p>
                  </div>
                  <div class="calendar_agenda_event_meta">
                    <p class="calendar_agenda_event_status text-xs font-semibold">{{ statusLabel(event) }}</p>
                    <p class="calendar_agenda_event_value text-xs font-mono">{{ fmt(event.amount) }}</p>
                  </div>
                </div>
              </NuxtLink>
            </div>

            <div v-else class="calendar_agenda_empty text-sm s-faint">Sem vencimentos nesse dia.</div>
          </div>
        </div>
      </div>

      <div class="calendar_alerts card">
        <div class="calendar_section_intro">
          <h2 class="calendar_section_title font-semibold s-text">Alertas e contexto</h2>
          <p class="calendar_section_note text-xs s-faint">Notificacoes calculadas a partir de vencimentos, faturas, metas, parcelas e historico recente.</p>
        </div>

        <div v-if="alertItems.length > 0" class="calendar_alerts_list">
          <NuxtLink
            v-for="alert in alertItems"
            :key="alert.id"
            :to="alert.route || '/calendar'"
            class="calendar_alert block rounded-xl px-3 py-3 transition-colors hover:s-border-2"
            :class="alertToneClass(alert.tone)"
          >
            <div class="calendar_alert_header">
              <div class="calendar_alert_body">
                <p class="calendar_alert_label text-xs font-semibold uppercase tracking-wide opacity-80">{{ alert.label }}</p>
                <p class="calendar_alert_text text-sm font-medium leading-5">{{ alert.text }}</p>
              </div>
              <svg class="calendar_alert_icon w-4 h-4 flex-shrink-0 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </NuxtLink>
        </div>

        <div v-else class="calendar_alerts_empty rounded-xl p-4 text-sm s-faint soft-muted-strong">
          Nenhum alerta ativo para esta referencia. Conforme novos vencimentos se aproximarem, eles aparecem aqui.
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.calendar {
  display: grid;
  gap: 1.5rem;
}

.calendar_header {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.calendar_intro {
  min-width: 0;
}

.calendar_intro_row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.calendar_note {
  margin-top: 0.25rem;
}

.calendar_toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.calendar_controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: var(--radius-lg);
  padding: 0.375rem 0.5rem;
}

.calendar_controls_label {
  min-width: 11rem;
  text-align: center;
}

.calendar_stats {
  display: grid;
  gap: 0.75rem;
}

.calendar_stat {
  display: grid;
  gap: 0.25rem;
}

.calendar_section_header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.calendar_section_intro {
  min-width: 0;
}

.calendar_section_note,
.calendar_alert_text {
  margin-top: 0.25rem;
}

.calendar_legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.calendar_grid_scroll {
  overflow-x: auto;
}

.calendar_grid {
  display: grid;
  min-width: 860px;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.5rem;
}

.calendar_day {
  min-height: 148px;
}

.calendar_day_header,
.calendar_agenda_item_header,
.calendar_event_header,
.calendar_alert_header {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
}

.calendar_day_header,
.calendar_agenda_item_header {
  align-items: center;
  margin-bottom: 0.5rem;
}

.calendar_event_header,
.calendar_alert_header {
  align-items: flex-start;
}

.calendar_day_events,
.calendar_alerts_list {
  display: grid;
  gap: 0.5rem;
}

.calendar_day_more {
  padding-inline: 0.25rem;
}

.calendar_event_body,
.calendar_agenda_event_body,
.calendar_alert_body,
.calendar_agenda_meta {
  min-width: 0;
}

.calendar_event_status,
.calendar_alert_icon,
.calendar_agenda_event_meta {
  flex-shrink: 0;
}

.calendar_agenda_event_meta {
  text-align: right;
}

.calendar_panels {
  display: grid;
  gap: 1rem;
}

.calendar_agenda,
.calendar_alerts,
.calendar_month {
  display: grid;
  gap: 1rem;
}

.calendar_agenda_list {
  display: grid;
  gap: 0.5rem;
}

.calendar_agenda_events {
  display: grid;
  gap: 0.5rem;
}

.calendar_agenda_event_header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

@media (min-width: 640px) {
  .calendar_stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 768px) {
  .calendar_agenda_list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .calendar_header {
    flex-direction: row;
    align-items: flex-start;
    justify-content: space-between;
  }
}

@media (min-width: 1280px) {
  .calendar_stats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .calendar_panels {
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.9fr);
  }

  .calendar_agenda_list {
    grid-template-columns: 1fr;
  }
}
</style>
