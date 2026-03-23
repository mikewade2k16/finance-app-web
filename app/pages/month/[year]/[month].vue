<script setup lang="ts">
import type { Category } from '~/stores/finance'
import { useFinanceStore } from '~/stores/finance'
import DonutChart from '~/components/charts/DonutChart.vue'

const route = useRoute()
const store = useFinanceStore()
const router = useRouter()

if (import.meta.client) {
  store.loadFromStorage()
}

const year = computed(() => Number(route.params.year))
const month = computed(() => Number(route.params.month))
const monthKey = computed(() => `${year.value}-${String(month.value).padStart(2, '0')}`)

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]
const monthLabel = computed(() => `${MONTH_NAMES[month.value - 1]} ${year.value}`)

const data = computed(() => store.months[monthKey.value])
const summary = computed(() => store.monthSummary(monthKey.value))
const totalIncome = computed(() => store.monthTotalIncome(monthKey.value))

// Create if doesn't exist, sync templates if missing
watch(monthKey, (key) => {
  if (!store.months[key]) {
    store.createMonth(year.value, month.value)
  } else {
    store.syncTemplates(key)
  }
}, { immediate: true })

const isFinalized = computed(() => !!data.value?.finalized)

const CATEGORIES: Category[] = ['cards', 'fixed', 'loans', 'variable']

// ─── Search & Sort ────────────────────────────────────────────────────────────
const searchQuery = ref('')
const sortBy = ref<'default' | 'name' | 'value-asc' | 'value-desc' | 'status'>('default')

const expensesByCategory = computed(() => {
  const result: Record<Category, typeof data.value.expenses> = {
    cards: [], fixed: [], loans: [], variable: [],
  }
  if (!data.value) return result

  const q = searchQuery.value.toLowerCase().trim()

  for (const e of data.value.expenses) {
    // Filter by search
    if (q && !e.name.toLowerCase().includes(q) && !(e.person || '').toLowerCase().includes(q)) continue
    result[e.category].push(e)
  }

  // Sort each category
  if (sortBy.value !== 'default') {
    const sorter = (a: any, b: any) => {
      switch (sortBy.value) {
        case 'name': return a.name.localeCompare(b.name)
        case 'value-asc': return a.amount - b.amount
        case 'value-desc': return b.amount - a.amount
        case 'status': return (a.paid ? 1 : 0) - (b.paid ? 1 : 0) // unpaid first
        default: return 0
      }
    }
    for (const cat of CATEGORIES) result[cat].sort(sorter)
  }

  return result
})

// Modal add expense
const showAddModal = ref(false)
const addCategory = ref<Category>('cards')

function openAdd(cat: Category) {
  addCategory.value = cat
  showAddModal.value = true
}

// Navigate months
function prevMonth() {
  let m = month.value - 1
  let y = year.value
  if (m < 1) { m = 12; y-- }
  router.push(`/month/${y}/${m}`)
}
function nextMonth() {
  let m = month.value + 1
  let y = year.value
  if (m > 12) { m = 1; y++ }
  router.push(`/month/${y}/${m}`)
}

function fmt(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// Export
const { exportMonth } = useExportCsv()

// Delete month
const confirmDelete = ref(false)
function deleteMonth() {
  store.deleteMonth(monthKey.value)
  router.push('/planning')
}

// Duplicate month
const showDuplicate = ref(false)

function onDuplicateDone(targets: string[]) {
  showDuplicate.value = false
  if (targets.length === 1) {
    const [y, m] = targets[0]!.split('-').map(Number)
    router.push(`/month/${y}/${m}`)
  }
}

// ─── Spending limit alerts ────────────────────────────────────────────────────

const alerts = computed(() => {
  const result: { name: string; spent: number; limit: number; pct: number; exceeded: boolean }[] = []
  for (const lim of store.spendingLimits) {
    let spent = 0
    if (lim.category) {
      spent = store.categorySpent(monthKey.value, lim.category)
    } else if (lim.templateId) {
      const exp = data.value?.expenses.find(e => e.templateId === lim.templateId)
      spent = exp?.amount || 0
    }
    if (spent <= 0) continue
    const pct = Math.round((spent / lim.amount) * 100)
    if (pct >= (lim.alertAt || 80)) {
      result.push({ name: lim.name, spent, limit: lim.amount, pct, exceeded: pct >= 100 })
    }
  }
  return result
})

// ─── Card closing info ────────────────────────────────────────────────────────

const cardInfo = computed(() => {
  return store.cards
    .filter(c => c.closingDay || c.dueDay)
    .map(c => ({
      name: c.person ? `${c.name} (${c.person})` : c.name,
      closingDay: c.closingDay,
      dueDay: c.dueDay,
    }))
})
</script>

<template>
  <div class="space-y-5">
    <!-- ─── Header ───────────────────────────────────────────────────────── -->
    <div class="flex items-center gap-3">
      <NuxtLink to="/planning" class="btn-ghost p-2" title="Voltar ao planejamento">
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </NuxtLink>

      <div class="flex-1 flex items-center justify-center gap-3">
        <button @click="prevMonth" class="btn-ghost p-1.5">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 class="text-xl font-bold s-text min-w-48 text-center">{{ monthLabel }}</h1>
        <button @click="nextMonth" class="btn-ghost p-1.5">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      <div class="flex items-center gap-1">
        <button
          @click="store.toggleFinalized(monthKey)"
          class="btn-ghost p-2 transition-colors"
          :class="isFinalized ? 's-success' : 's-faint'"
          :title="isFinalized ? 'Mês finalizado — clique para reabrir' : 'Finalizar mês'"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path v-if="isFinalized" stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            <path v-else stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
          </svg>
        </button>
        <button @click="exportMonth(monthKey)" class="btn-ghost p-2 s-faint hover:s-accent transition-colors" title="Exportar CSV">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </button>
        <button @click="showDuplicate = true" class="btn-ghost p-2 s-faint hover:s-accent transition-colors" title="Duplicar para outro mes">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        </button>
        <button @click="confirmDelete = true" class="btn-ghost p-2 s-faint hover:s-danger transition-colors" title="Excluir mes">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>
    </div>

    <!-- ─── Finalized banner ──────────────────────────────────────────────── -->
    <div
      v-if="isFinalized"
      class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm"
      style="background-color: color-mix(in srgb, var(--color-success) 10%, var(--color-surface)); border: 1px solid color-mix(in srgb, var(--color-success) 25%, var(--color-border)); color: var(--color-success);"
    >
      <svg class="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span class="font-medium">Mês finalizado</span>
      <button @click="store.toggleFinalized(monthKey)" class="ml-auto text-xs underline opacity-70 hover:opacity-100">Reabrir</button>
    </div>

    <!-- ─── Alertas de limite ────────────────────────────────────────────── -->
    <div v-if="alerts.length > 0" class="space-y-2">
      <div
        v-for="a in alerts" :key="a.name"
        class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm"
        :style="a.exceeded
          ? 'background-color: color-mix(in srgb, var(--color-danger) 12%, var(--color-surface)); border: 1px solid color-mix(in srgb, var(--color-danger) 30%, var(--color-border)); color: var(--color-danger);'
          : 'background-color: color-mix(in srgb, var(--color-warning) 12%, var(--color-surface)); border: 1px solid color-mix(in srgb, var(--color-warning) 30%, var(--color-border)); color: var(--color-warning);'"
      >
        <svg style="width: 1rem; height: 1rem; flex-shrink: 0;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
        <div class="flex-1 min-w-0">
          <span class="font-medium">{{ a.name }}</span>
          <span class="s-muted"> — {{ fmt(a.spent) }} de {{ fmt(a.limit) }} ({{ a.pct }}%)</span>
        </div>
        <div class="w-16 h-1.5 rounded-full overflow-hidden flex-shrink-0" style="background-color: var(--color-surface-3);">
          <div class="h-full rounded-full" :style="{ width: `${Math.min(a.pct, 100)}%`, backgroundColor: a.exceeded ? 'var(--color-danger)' : 'var(--color-warning)' }" />
        </div>
      </div>
    </div>

    <!-- ─── Summary + Donut grid ─────────────────────────────────────────── -->
    <div class="grid gap-4 lg:grid-cols-3">
      <div class="lg:col-span-2">
        <MonthSummaryCard
          :total="summary.total"
          :paid="summary.paid"
          :remaining="summary.remaining"
          :total-income="totalIncome"
          :by-category="summary.byCategory"
        />
      </div>
      <div v-if="summary.total > 0" class="card flex items-center justify-center" style="min-height: 180px;">
        <div style="width: 160px; height: 160px;">
          <DonutChart :by-category="summary.byCategory" />
        </div>
      </div>
    </div>

    <!-- ─── Income section ───────────────────────────────────────────────── -->
    <MonthIncomeSection :month-key="monthKey" />

    <!-- ─── Card closing info ────────────────────────────────────────────── -->
    <div
      v-if="cardInfo.length > 0"
      class="card p-3"
    >
      <div class="flex items-center gap-2 mb-2">
        <span class="text-sm">💳</span>
        <span class="text-xs font-semibold s-muted uppercase tracking-wide">Cartões — Fechamento e Vencimento</span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div
          v-for="c in cardInfo" :key="c.name"
          class="flex flex-col gap-0.5 px-2.5 py-2 rounded-lg"
          style="background-color: var(--color-surface-2);"
        >
          <span class="text-sm font-medium s-text">{{ c.name }}</span>
          <div class="text-xs s-faint">
            <span v-if="c.closingDay">Fecha dia <strong class="s-muted">{{ c.closingDay }}</strong></span>
            <span v-if="c.closingDay && c.dueDay"> · </span>
            <span v-if="c.dueDay">Vence dia <strong class="s-muted">{{ c.dueDay }}</strong></span>
          </div>
        </div>
      </div>
    </div>

    <!-- ─── Search & Sort ──────────────────────────────────────────────── -->
    <div v-if="data && data.expenses.length > 0" class="flex flex-wrap items-center gap-2">
      <div class="relative flex-1 min-w-48">
        <svg class="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 s-faint pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Buscar lancamento..."
          class="input pl-8 py-1.5 text-sm w-full"
        />
        <button
          v-if="searchQuery"
          @click="searchQuery = ''"
          class="absolute right-2 top-1/2 -translate-y-1/2 s-faint hover:s-text"
        >
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <select
        v-model="sortBy"
        class="input py-1.5 text-xs pr-6"
        style="min-width: 120px;"
      >
        <option value="default">Ordenar: padrao</option>
        <option value="name">Nome A-Z</option>
        <option value="value-desc">Maior valor</option>
        <option value="value-asc">Menor valor</option>
        <option value="status">Pendentes primeiro</option>
      </select>
    </div>

    <!-- ─── Expense groups ───────────────────────────────────────────────── -->
    <div class="space-y-4">
      <ExpenseGroup
        v-for="cat in CATEGORIES"
        :key="cat"
        :category="cat"
        :expenses="expensesByCategory[cat]"
        :month-key="monthKey"
        :suggestions="cat === 'variable' ? (data?.variableSuggestions || []) : []"
        @add="openAdd"
      />
    </div>

    <!-- ─── FAB ──────────────────────────────────────────────────────────── -->
    <button
      @click="showAddModal = true"
      class="fixed bottom-6 right-6 w-14 h-14 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95"
      style="background-color: var(--color-accent); color: #fff; box-shadow: 0 4px 20px var(--color-accent-glow);"
    >
      <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
      </svg>
    </button>

    <!-- ─── Add expense modal ────────────────────────────────────────────── -->
    <AddExpenseModal
      v-if="showAddModal"
      :month-key="monthKey"
      :initial-category="addCategory"
      @close="showAddModal = false"
    />

    <!-- ─── Delete confirmation ──────────────────────────────────────────── -->
    <BaseModal
      :open="confirmDelete"
      title="Excluir mes"
      max-width="24rem"
      @close="confirmDelete = false"
    >
      <div class="space-y-4">
        <p class="text-sm s-muted">
          Tem certeza que deseja excluir <strong class="s-text">{{ monthLabel }}</strong>?
          Esta acao nao pode ser desfeita.
        </p>
        <div class="flex gap-3">
          <button @click="confirmDelete = false" class="btn btn-ghost flex-1 justify-center">Cancelar</button>
          <button @click="deleteMonth" class="btn btn-danger flex-1 justify-center">Excluir</button>
        </div>
      </div>
    </BaseModal>

    <!-- ─── Duplicate month modal ──────────────────────────────────────────── -->
    <DuplicateMonthModal
      :open="showDuplicate"
      :source-key="monthKey"
      @close="showDuplicate = false"
      @done="onDuplicateDone"
    />
  </div>
</template>
