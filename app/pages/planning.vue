<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'

const store = useFinanceStore()
const { exportPlanning } = useExportCsv()
onMounted(() => store.loadFromStorage())

const now = new Date()
const currentYear = now.getFullYear()
const currentMonth = now.getMonth() + 1

const MONTH_NAMES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
const MONTH_NAMES_SHORT = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']

function mkKey(y: number, m: number) {
  return `${y}-${String(m).padStart(2, '0')}`
}
function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const selectedYear = ref(currentYear)

const yearMonths = computed(() => {
  return Array.from({ length: 12 }, (_, i) => {
    const m = i + 1
    const key = mkKey(selectedYear.value, m)
    const data = store.months[key]
    const summary = data ? store.monthSummary(key) : null
    const projected = store.monthProjected(key)
    const projectedIncome = store.monthFixedIncome(key)
    const actualIncome = store.monthTotalIncome(key)
    const isCurrent = selectedYear.value === currentYear && m === currentMonth
    const isFuture = selectedYear.value > currentYear || (selectedYear.value === currentYear && m > currentMonth)
    const balance = data
      ? actualIncome - (summary?.total || 0)
      : projectedIncome - projected
    return {
      month: m, year: selectedYear.value, key, data, summary,
      projected, projectedIncome, actualIncome, balance,
      isCurrent, isFuture,
    }
  })
})

const yearTotals = computed(() => {
  let totalExpenses = 0, paid = 0, totalIncome = 0
  for (const m of yearMonths.value) {
    if (m.summary) {
      totalExpenses += m.summary.total
      paid += m.summary.paid
      totalIncome += m.actualIncome
    } else {
      // Projetado para meses sem dados
      totalExpenses += m.projected
      totalIncome += m.projectedIncome
    }
  }
  return {
    totalExpenses,
    paid,
    remaining: totalExpenses - paid,
    totalIncome,
    balance: totalIncome - totalExpenses,
  }
})

const monthsWithData = computed(() => yearMonths.value.filter(m => m.data).length)

function statusConfig(item: typeof yearMonths.value[0]) {
  if (!item.data) {
    if (item.projected > 0 || item.projectedIncome > 0) {
      return {
        label: 'Projetado',
        dotStyle: 'background-color: var(--color-text-faint)',
        cardStyle: 'border-style: dashed;',
        textStyle: 'color: var(--color-text-faint)',
      }
    }
    return {
      label: 'Vazio',
      dotStyle: 'background-color: var(--color-surface-3)',
      cardStyle: '',
      textStyle: 'color: var(--color-text-faint)',
    }
  }
  if (!item.summary) return {
    label: '',
    dotStyle: 'background-color: var(--color-surface-3)',
    cardStyle: '',
    textStyle: 'color: var(--color-text-faint)',
  }
  // Mês finalizado pelo usuário
  if (item.data.finalized)
    return {
      label: 'Finalizado',
      dotStyle: 'background-color: var(--color-success)',
      cardStyle: 'border-color: color-mix(in srgb, var(--color-success) 30%, var(--color-border)); background-color: color-mix(in srgb, var(--color-success) 8%, var(--color-surface));',
      textStyle: 'color: var(--color-success)',
    }
  if (item.summary.remaining === 0 && item.summary.total > 0)
    return {
      label: 'Quitado',
      dotStyle: 'background-color: var(--color-success)',
      cardStyle: 'border-color: color-mix(in srgb, var(--color-success) 25%, var(--color-border)); background-color: color-mix(in srgb, var(--color-success) 5%, var(--color-surface));',
      textStyle: 'color: var(--color-success)',
    }
  if (item.summary.paid > 0)
    return {
      label: 'Parcial',
      dotStyle: 'background-color: var(--color-warning)',
      cardStyle: 'border-color: color-mix(in srgb, var(--color-warning) 25%, var(--color-border)); background-color: color-mix(in srgb, var(--color-warning) 5%, var(--color-surface));',
      textStyle: 'color: var(--color-warning)',
    }
  if (item.isFuture)
    return {
      label: 'Planejado',
      dotStyle: 'background-color: var(--color-accent)',
      cardStyle: 'border-color: color-mix(in srgb, var(--color-accent) 25%, var(--color-border)); background-color: color-mix(in srgb, var(--color-accent) 5%, var(--color-surface));',
      textStyle: 'color: var(--color-accent)',
    }
  return {
    label: 'Pendente',
    dotStyle: 'background-color: var(--color-danger)',
    cardStyle: 'border-color: color-mix(in srgb, var(--color-danger) 25%, var(--color-border)); background-color: color-mix(in srgb, var(--color-danger) 5%, var(--color-surface));',
    textStyle: 'color: var(--color-danger)',
  }
}

function createAndGo(year: number, month: number) {
  store.createMonth(year, month)
  navigateTo(`/month/${year}/${month}`)
}

function categoryPercent(amount: number, total: number) {
  if (!total) return 0
  return Math.round((amount / total) * 100)
}

const categoryColorVars = ['var(--color-cards)', 'var(--color-fixed)', 'var(--color-loans)', 'var(--color-variable)']

const legendItems = [
  { label: 'Finalizado',  style: 'background-color: var(--color-success)' },
  { label: 'Quitado',     style: 'background-color: var(--color-success)' },
  { label: 'Pago parcial',style: 'background-color: var(--color-warning)'  },
  { label: 'Pendente',    style: 'background-color: var(--color-danger)'   },
  { label: 'Planejado',   style: 'background-color: var(--color-accent)'   },
  { label: 'Projetado',   style: 'background-color: var(--color-text-faint)'},
  { label: 'Vazio',       style: 'background-color: var(--color-surface-3)'},
]
</script>

<template>
  <div class="space-y-6">
    <!-- ─── Header ────────────────────────────────────────────────────────── -->
    <div class="flex items-start justify-between">
      <div>
        <h1 class="text-2xl font-bold s-text">Planejamento</h1>
        <p class="s-muted text-sm mt-1">Visão anual · despesas + entradas + saldo projetado</p>
      </div>

      <!-- Year nav + export -->
      <div class="flex items-center gap-2">
        <button
          @click="exportPlanning(selectedYear)"
          class="btn-ghost p-2 s-faint hover:s-accent transition-colors"
          title="Exportar CSV do ano"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </button>
      <div class="flex items-center gap-2 border rounded-xl px-2 py-1.5 s-border" style="background-color: var(--color-surface);">
        <button @click="selectedYear--" class="p-1 rounded-lg s-muted hover:s-text hover:s-surface-2 transition-colors">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <span class="font-bold s-text w-12 text-center">{{ selectedYear }}</span>
        <button @click="selectedYear++" class="p-1 rounded-lg s-muted hover:s-text hover:s-surface-2 transition-colors">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
      </div>
    </div>

    <!-- ─── Year summary strip ────────────────────────────────────────────── -->
    <div class="card">
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div>
          <p class="text-xs s-muted mb-1">Entradas (ano)</p>
          <p class="font-mono font-bold text-lg" style="color: var(--color-success);">{{ fmt(yearTotals.totalIncome) }}</p>
          <p class="text-xs s-faint">fixas + variáveis</p>
        </div>
        <div>
          <p class="text-xs s-muted mb-1">Gastos (ano)</p>
          <p class="font-mono font-bold text-lg s-text">{{ fmt(yearTotals.totalExpenses) }}</p>
          <p class="text-xs s-faint">total despesas</p>
        </div>
        <div>
          <p class="text-xs s-muted mb-1">Já pago</p>
          <p class="font-mono font-bold text-lg s-success">{{ fmt(yearTotals.paid) }}</p>
        </div>
        <div>
          <p class="text-xs s-muted mb-1">Em aberto</p>
          <p class="font-mono font-bold text-lg s-danger">{{ fmt(yearTotals.remaining) }}</p>
        </div>
        <div>
          <p class="text-xs s-muted mb-1">Saldo projetado</p>
          <p
            class="font-mono font-bold text-lg"
            :style="yearTotals.balance >= 0 ? 'color: var(--color-success)' : 'color: var(--color-danger)'"
          >{{ fmt(yearTotals.balance) }}</p>
          <p class="text-xs s-faint">entradas − gastos</p>
        </div>
      </div>

      <!-- Mini year progress bar -->
      <div class="mt-4 flex gap-1">
        <div
          v-for="item in yearMonths"
          :key="item.key"
          class="flex-1 h-2 rounded-full transition-all"
          :style="[
            !item.data && item.projected > 0
              ? 'background-color: var(--color-text-faint); opacity: 0.5'
              : !item.data
                ? 'background-color: var(--color-surface-3)'
                : item.summary?.remaining === 0 && item.summary?.total > 0
                  ? 'background-color: var(--color-success)'
                  : item.summary?.paid
                    ? 'background-color: var(--color-warning)'
                    : item.isFuture
                      ? 'background-color: var(--color-accent)'
                      : 'background-color: var(--color-danger)',
            item.isCurrent ? 'box-shadow: 0 0 0 2px var(--color-bg), 0 0 0 3.5px var(--color-accent)' : ''
          ].filter(Boolean).join('; ')"
          :title="MONTH_NAMES[item.month - 1]"
        />
      </div>
      <div class="flex justify-between mt-1">
        <span class="text-xs s-faint">Jan</span>
        <span class="text-xs s-faint">Dez</span>
      </div>
    </div>

    <!-- ─── Nota sobre projeção ───────────────────────────────────────────── -->
    <div
      v-if="store.templates.filter(t => t.active).length > 0 && monthsWithData < 12"
      class="flex items-start gap-2 px-3 py-2.5 rounded-xl text-xs s-muted"
      style="background-color: var(--color-surface-2); border: 1px solid var(--color-border);"
    >
      <svg style="width: 1rem; height: 1rem; flex-shrink: 0; margin-top: 0.1rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span>
        Meses sem dados mostram <strong>valores projetados</strong> com base nos seus templates fixos ativos.
        Clique em um mês para criá-lo e registrar os gastos reais.
      </span>
    </div>

    <!-- ─── Month grid ────────────────────────────────────────────────────── -->
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      <div v-for="item in yearMonths" :key="item.key">

        <!-- Mês com dados reais -->
        <NuxtLink
          v-if="item.data"
          :to="`/month/${item.year}/${item.month}`"
          class="flex flex-col gap-2 p-4 rounded-xl border transition-all hover:scale-[1.02] group"
          :style="statusConfig(item).cardStyle + (item.isCurrent ? '; box-shadow: 0 0 0 2px var(--color-accent-dim), 0 0 0 3px var(--color-accent)' : '')"
        >
          <!-- Cabeçalho -->
          <div class="flex items-start justify-between">
            <div>
              <div class="flex items-center gap-1.5 mb-0.5">
                <div class="w-2 h-2 rounded-full flex-shrink-0" :style="statusConfig(item).dotStyle" />
                <span class="text-xs font-semibold" :style="item.isCurrent ? 'color: var(--color-accent)' : 'color: var(--color-text-muted)'">
                  {{ item.isCurrent ? 'Atual' : statusConfig(item).label }}
                </span>
              </div>
              <p class="font-bold s-text leading-tight">{{ MONTH_NAMES_SHORT[item.month - 1] }}</p>
            </div>
            <svg class="w-4 h-4 s-faint mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </div>

          <!-- Gastos -->
          <div v-if="item.summary">
            <p class="font-mono font-bold text-base s-text leading-none">{{ fmt(item.summary.total) }}</p>
            <p class="text-xs s-faint mt-0.5">despesas</p>
          </div>

          <!-- Entradas + saldo -->
          <div v-if="item.actualIncome > 0" class="flex items-center justify-between">
            <span class="text-xs" style="color: var(--color-success);">↑ {{ fmt(item.actualIncome) }}</span>
            <span
              class="text-xs font-semibold"
              :style="item.balance >= 0 ? 'color: var(--color-success)' : 'color: var(--color-danger)'"
            >
              {{ item.balance >= 0 ? '+' : '' }}{{ fmt(item.balance) }}
            </span>
          </div>

          <!-- Category sparkbar -->
          <div v-if="item.summary && item.summary.total > 0" class="flex gap-0.5 h-1.5 rounded-full overflow-hidden">
            <div
              v-for="(amount, i) in [item.summary.byCategory.cards, item.summary.byCategory.fixed, item.summary.byCategory.loans, item.summary.byCategory.variable]"
              :key="i"
              :style="{ width: `${categoryPercent(amount, item.summary.total)}%`, backgroundColor: categoryColorVars[i] }"
            />
          </div>

          <!-- Progress bar (pago vs total) -->
          <div v-if="item.summary && item.summary.total > 0" class="h-1 rounded-full overflow-hidden" style="background-color: var(--color-surface-3);">
            <div
              class="h-full rounded-full transition-all"
              :style="{
                width: `${Math.round((item.summary.paid / item.summary.total) * 100)}%`,
                backgroundColor: item.summary.remaining === 0 ? 'var(--color-success)' : 'var(--color-accent)'
              }"
            />
          </div>

          <p class="text-xs" :style="statusConfig(item).textStyle">
            <template v-if="item.data?.finalized">✓ finalizado</template>
            <template v-else-if="item.summary && item.summary.remaining === 0 && item.summary.total > 0">✓ quitado</template>
            <template v-else-if="item.summary && item.summary.remaining > 0">falta {{ fmt(item.summary.remaining) }}</template>
          </p>
        </NuxtLink>

        <!-- Mês sem dados — mostra projetado se houver templates -->
        <button
          v-else
          @click="createAndGo(item.year, item.month)"
          class="w-full flex flex-col gap-2 p-4 rounded-xl border transition-all hover:scale-[1.02] text-left"
          :style="[
            item.isCurrent
              ? 'border-color: color-mix(in srgb, var(--color-accent) 40%, transparent); color: var(--color-accent);'
              : item.projected > 0
                ? 'border-style: dashed; border-color: var(--color-border); color: var(--color-text-faint);'
                : 'border-style: dashed; border-color: var(--color-border); color: var(--color-text-faint);'
          ].join('')"
        >
          <div class="flex items-start justify-between">
            <div>
              <div class="flex items-center gap-1.5 mb-0.5">
                <div class="w-2 h-2 rounded-full flex-shrink-0" :style="statusConfig(item).dotStyle" />
                <span class="text-xs font-semibold" style="color: inherit;">{{ statusConfig(item).label }}</span>
              </div>
              <p class="font-bold leading-tight" style="color: var(--color-text);">{{ MONTH_NAMES_SHORT[item.month - 1] }}</p>
            </div>
            <svg class="w-4 h-4 opacity-30 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </div>

          <!-- Projetado com base em templates -->
          <template v-if="item.projected > 0 || item.projectedIncome > 0">
            <div>
              <p class="font-mono font-bold text-base s-text leading-none">{{ fmt(item.projected) }}</p>
              <p class="text-xs s-faint mt-0.5">projetado (templates)</p>
            </div>
            <div v-if="item.projectedIncome > 0" class="flex items-center justify-between">
              <span class="text-xs" style="color: var(--color-success); opacity: 0.7;">↑ {{ fmt(item.projectedIncome) }}</span>
              <span
                class="text-xs font-semibold"
                :style="item.balance >= 0 ? 'color: var(--color-success); opacity: 0.7;' : 'color: var(--color-danger); opacity: 0.7;'"
              >
                {{ item.balance >= 0 ? '+' : '' }}{{ fmt(item.balance) }}
              </span>
            </div>
          </template>

          <!-- Sem templates -->
          <template v-else>
            <div class="flex-1 flex items-center justify-center py-2">
              <span class="text-xs opacity-60">Criar mês</span>
            </div>
          </template>
        </button>
      </div>
    </div>

    <!-- ─── Legend ─────────────────────────────────────────────────────────── -->
    <div class="flex flex-wrap gap-4 justify-center pb-2">
      <div v-for="item in legendItems" :key="item.label" class="flex items-center gap-1.5 text-xs s-muted">
        <div class="w-2 h-2 rounded-full" :style="item.style" />
        {{ item.label }}
      </div>
    </div>
  </div>
</template>
