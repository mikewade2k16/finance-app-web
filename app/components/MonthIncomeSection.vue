<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'

const props = defineProps<{ monthKey: string }>()
const store = useFinanceStore()

// ─── Entradas fixas do mês ────────────────────────────────────────────────────

const fixedInMonth = computed(() => {
  const [y, m] = props.monthKey.split('-').map(Number)
  const monthTotal = y * 12 + m
  return store.incomeTemplates.filter(t => {
    if (!t.active) return false
    const [sy, sm] = t.startMonthKey.split('-').map(Number)
    return monthTotal >= sy * 12 + sm
  })
})

const totalFixed = computed(() => fixedInMonth.value.reduce((s, t) => s + t.amount, 0))

// ─── Entradas variáveis do mês ────────────────────────────────────────────────

const variableEntries = computed(() => store.months[props.monthKey]?.incomeEntries || [])
const totalVariable = computed(() => variableEntries.value.reduce((s, e) => s + e.amount, 0))
const totalIncome = computed(() => totalFixed.value + totalVariable.value)

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// ─── Inline add ───────────────────────────────────────────────────────────────

const addingEntry = ref(false)
const inlineEntry = reactive({ name: '', amount: '', person: '' })
const inlineNameRef = ref<HTMLInputElement | null>(null)

function startAdd() {
  inlineEntry.name = ''
  inlineEntry.amount = ''
  inlineEntry.person = ''
  addingEntry.value = true
  nextTick(() => inlineNameRef.value?.focus())
}

function saveInline() {
  const amount = parseFloat(inlineEntry.amount)
  if (!inlineEntry.name.trim() || !amount || amount <= 0) return

  const [y, m] = props.monthKey.split('-').map(Number)
  if (!store.months[props.monthKey]) store.createMonth(y, m, false)

  store.addIncomeEntry(props.monthKey, {
    name: inlineEntry.name.trim(),
    amount,
    person: inlineEntry.person.trim() || undefined,
  })

  inlineEntry.name = ''
  inlineEntry.amount = ''
  inlineEntry.person = ''
  nextTick(() => inlineNameRef.value?.focus())
}

function cancelInline() {
  addingEntry.value = false
}

function removeEntry(id: string) {
  store.removeIncomeEntry(props.monthKey, id)
}

// ─── Expose total para o pai usar ─────────────────────────────────────────────
defineExpose({ totalIncome })
</script>

<template>
  <div class="card">
    <!-- Header -->
    <div
      class="flex items-center justify-between mb-3 pb-2 border-b"
      style="border-color: color-mix(in srgb, var(--color-success) 35%, var(--color-border));"
    >
      <div class="flex items-center gap-2">
        <span class="text-lg">💰</span>
        <span class="font-semibold text-base" style="color: var(--color-success);">Entradas</span>
      </div>
      <div class="font-mono font-bold text-base" style="color: var(--color-success);">
        {{ fmt(totalIncome) }}
      </div>
    </div>

    <!-- Fixas -->
    <div v-if="fixedInMonth.length > 0" class="mb-3">
      <p class="text-xs s-faint font-semibold uppercase tracking-wide mb-2">Fixas</p>
      <div class="space-y-1">
        <div
          v-for="t in fixedInMonth" :key="t.id"
          class="flex items-center justify-between py-1.5 px-2 rounded-lg"
        >
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-1.5 h-1.5 rounded-full flex-shrink-0" style="background-color: var(--color-success);" />
            <span class="text-sm s-text truncate">{{ t.name }}</span>
            <span v-if="t.person" class="text-xs s-faint">({{ t.person }})</span>
          </div>
          <span class="font-mono text-sm font-semibold flex-shrink-0" style="color: var(--color-success);">
            {{ fmt(t.amount) }}
          </span>
        </div>
      </div>
      <div class="flex justify-between items-center px-2 pt-1 text-xs s-faint">
        <span>Subtotal fixas</span>
        <span class="font-mono font-semibold">{{ fmt(totalFixed) }}</span>
      </div>
    </div>

    <!-- Variáveis -->
    <div>
      <div class="flex items-center justify-between mb-2">
        <p class="text-xs s-faint font-semibold uppercase tracking-wide">Variáveis</p>
        <button
          v-if="!addingEntry"
          @click="startAdd"
          class="flex items-center gap-1 text-xs s-faint hover:s-text transition-colors"
        >
          <svg style="width: 0.75rem; height: 0.75rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Adicionar
        </button>
      </div>

      <div class="space-y-1">
        <div
          v-for="entry in variableEntries" :key="entry.id"
          class="flex items-center justify-between py-1.5 px-2 rounded-lg group"
        >
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-1.5 h-1.5 rounded-full flex-shrink-0" style="background-color: var(--color-accent);" />
            <span class="text-sm s-text truncate">{{ entry.name }}</span>
            <span v-if="entry.person" class="text-xs s-faint">({{ entry.person }})</span>
          </div>
          <div class="flex items-center gap-2 flex-shrink-0">
            <span class="font-mono text-sm font-semibold" style="color: var(--color-accent);">
              {{ fmt(entry.amount) }}
            </span>
            <button
              @click="removeEntry(entry.id)"
              class="w-5 h-5 flex items-center justify-center rounded opacity-0 group-hover:opacity-100 transition-opacity s-faint hover:s-danger"
            >
              <svg style="width: 0.75rem; height: 0.75rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Inline add -->
        <div v-if="addingEntry" class="flex items-center gap-2 py-1 px-1">
          <input
            ref="inlineNameRef"
            v-model="inlineEntry.name"
            class="input flex-1 text-sm"
            style="min-width: 0; height: 2rem; font-size: 0.8125rem;"
            placeholder="Descrição…"
            @keydown.enter.prevent="saveInline"
            @keydown.esc.prevent="cancelInline"
          />
          <input
            v-model="inlineEntry.amount"
            class="input text-sm"
            style="width: 5.5rem; height: 2rem; font-size: 0.8125rem;"
            type="number" step="0.01" placeholder="Valor"
            @keydown.enter.prevent="saveInline"
            @keydown.esc.prevent="cancelInline"
          />
          <input
            v-model="inlineEntry.person"
            class="input text-sm"
            style="width: 4rem; height: 2rem; font-size: 0.8125rem;"
            placeholder="Quem"
            @keydown.enter.prevent="saveInline"
            @keydown.esc.prevent="cancelInline"
          />
          <button
            @click="saveInline"
            class="flex-shrink-0 w-6 h-6 rounded flex items-center justify-center transition-colors"
            style="background-color: var(--color-accent); color: #fff; font-size: 0.75rem;"
          >✓</button>
          <button
            @click="cancelInline"
            class="flex-shrink-0 w-6 h-6 rounded flex items-center justify-center transition-colors s-faint hover:s-text"
            style="background-color: var(--color-surface-2); font-size: 0.75rem;"
          >✕</button>
        </div>

        <!-- Empty state -->
        <div v-if="variableEntries.length === 0 && !addingEntry" class="text-center s-faint text-sm py-2">
          Nenhum lançamento variável
        </div>
      </div>

      <!-- Subtotal variáveis -->
      <div v-if="variableEntries.length > 0" class="flex justify-between items-center px-2 pt-1 text-xs s-faint">
        <span>Subtotal variáveis</span>
        <span class="font-mono font-semibold">{{ fmt(totalVariable) }}</span>
      </div>
    </div>
  </div>
</template>
