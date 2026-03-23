<script setup lang="ts">
import { useFinanceStore, type IncomeTemplate } from '~/stores/finance'
import type { ComboOption } from '~/components/ComboBox.vue'

const store = useFinanceStore()
onMounted(() => store.loadFromStorage())

// ─── Mês selecionado ──────────────────────────────────────────────────────────

const now = new Date()
const currentYear = now.getFullYear()
const currentMonth = now.getMonth() + 1

function mkKey(y: number, m: number) {
  return `${y}-${String(m).padStart(2, '0')}`
}

const selectedKey = ref(mkKey(currentYear, currentMonth))

const MONTH_NAMES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

const monthOptions = computed(() => {
  const list = []
  for (let delta = -3; delta <= 6; delta++) {
    let m = currentMonth + delta
    let y = currentYear
    while (m < 1) { m += 12; y-- }
    while (m > 12) { m -= 12; y++ }
    list.push({ key: mkKey(y, m), label: `${MONTH_NAMES[m - 1]} ${y}` })
  }
  return list
})

const selectedLabel = computed(() =>
  monthOptions.value.find(o => o.key === selectedKey.value)?.label || selectedKey.value
)

// ─── Dados do mês ─────────────────────────────────────────────────────────────

const fixedInMonth = computed(() => {
  const [y, m] = selectedKey.value.split('-').map(Number)
  const monthTotal = y * 12 + m
  return store.incomeTemplates.filter(t => {
    if (!t.active) return false
    const [sy, sm] = t.startMonthKey.split('-').map(Number)
    return monthTotal >= sy * 12 + sm
  })
})

const totalFixed = computed(() => fixedInMonth.value.reduce((s, t) => s + t.amount, 0))
const variableEntries = computed(() => store.months[selectedKey.value]?.incomeEntries || [])
const totalVariable = computed(() => variableEntries.value.reduce((s, e) => s + e.amount, 0))
const totalIncome = computed(() => totalFixed.value + totalVariable.value)

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// ─── Entradas variáveis inline ────────────────────────────────────────────────

const addingEntry = ref(false)
const inlineEntry = reactive({ name: '', amount: '', person: '' })
const inlineNameRef = ref<HTMLInputElement | null>(null)

function startAddEntry() {
  inlineEntry.name = ''
  inlineEntry.amount = ''
  inlineEntry.person = ''
  addingEntry.value = true
  nextTick(() => inlineNameRef.value?.focus())
}

function saveInlineEntry() {
  const amount = parseFloat(inlineEntry.amount)
  if (!inlineEntry.name.trim() || !amount || amount <= 0) return

  const [y, m] = selectedKey.value.split('-').map(Number)
  if (!store.months[selectedKey.value]) store.createMonth(y, m)

  store.addIncomeEntry(selectedKey.value, {
    name: inlineEntry.name.trim(),
    amount,
    person: inlineEntry.person.trim() || undefined,
  })

  // Reset para mais entradas
  inlineEntry.name = ''
  inlineEntry.amount = ''
  inlineEntry.person = ''
  nextTick(() => inlineNameRef.value?.focus())
}

function cancelInlineEntry() {
  addingEntry.value = false
}

function removeEntry(entryId: string) {
  store.removeIncomeEntry(selectedKey.value, entryId)
}

// ─── Templates de entrada fixa ────────────────────────────────────────────────

const INCOME_NAME_OPTIONS: ComboOption[] = [
  { id: 'Salário', label: 'Salário' },
  { id: 'Salário Líquido', label: 'Salário Líquido' },
  { id: 'Freelance', label: 'Freelance' },
  { id: 'Renda Extra', label: 'Renda Extra' },
  { id: 'Aluguel Recebido', label: 'Aluguel Recebido' },
  { id: 'Pensão', label: 'Pensão' },
  { id: 'Investimentos', label: 'Investimentos' },
  { id: 'Dividendos', label: 'Dividendos' },
  { id: 'Décimo Terceiro', label: 'Décimo Terceiro' },
  { id: 'Férias', label: 'Férias' },
]

const showTemplateModal = ref(false)
const editingTemplateId = ref<string | null>(null)
const templateForm = reactive({
  name: '',
  amount: '',
  person: '',
  startMonthKey: mkKey(currentYear, currentMonth),
  active: true,
  note: '',
})

function openNewTemplate() {
  editingTemplateId.value = null
  templateForm.name = ''
  templateForm.amount = ''
  templateForm.person = ''
  templateForm.startMonthKey = selectedKey.value
  templateForm.active = true
  templateForm.note = ''
  showTemplateModal.value = true
}

function openEditTemplate(t: IncomeTemplate) {
  editingTemplateId.value = t.id
  templateForm.name = t.name
  templateForm.amount = String(t.amount)
  templateForm.person = t.person || ''
  templateForm.startMonthKey = t.startMonthKey
  templateForm.active = t.active
  templateForm.note = t.note || ''
  showTemplateModal.value = true
}

function saveTemplate() {
  const amount = parseFloat(templateForm.amount)
  if (!templateForm.name.trim() || !amount || amount <= 0) return

  const data = {
    name: templateForm.name.trim(),
    amount,
    person: templateForm.person.trim() || undefined,
    startMonthKey: templateForm.startMonthKey,
    active: templateForm.active,
    note: templateForm.note.trim() || undefined,
  }

  if (editingTemplateId.value) {
    store.updateIncomeTemplate(editingTemplateId.value, data)
  } else {
    store.addIncomeTemplate(data)
  }
  showTemplateModal.value = false
}

const allTemplates = computed(() => store.incomeTemplates)
const totalAllActive = computed(() =>
  store.incomeTemplates.filter(t => t.active).reduce((s, t) => s + t.amount, 0)
)
</script>

<template>
  <div>
    <!-- ── Cabeçalho ──────────────────────────────────────────────────────── -->
    <div class="flex items-center justify-between gap-4 mb-6">
      <div>
        <h1 class="text-xl font-bold s-text">Entradas</h1>
        <p class="text-sm s-muted mt-0.5">Renda fixa e variável por mês</p>
      </div>
      <button @click="openNewTemplate" class="btn btn-primary text-sm">
        + Nova entrada fixa
      </button>
    </div>

    <!-- ── Seletor de mês ─────────────────────────────────────────────────── -->
    <div class="flex items-center gap-3 mb-6">
      <label class="text-sm s-muted font-medium">Mês:</label>
      <select v-model="selectedKey" class="input" style="max-width: 200px; cursor: pointer;">
        <option v-for="opt in monthOptions" :key="opt.key" :value="opt.key">
          {{ opt.label }}
        </option>
      </select>
    </div>

    <!-- ── Cards de resumo ────────────────────────────────────────────────── -->
    <div class="grid grid-cols-3 gap-3 mb-6">
      <div class="card p-4">
        <p class="text-xs s-muted mb-1">Entradas Fixas</p>
        <p class="text-lg font-bold" style="color: var(--color-success);">{{ fmt(totalFixed) }}</p>
        <p class="text-xs s-faint mt-0.5">{{ fixedInMonth.length }} template{{ fixedInMonth.length !== 1 ? 's' : '' }}</p>
      </div>
      <div class="card p-4">
        <p class="text-xs s-muted mb-1">Entradas Variáveis</p>
        <p class="text-lg font-bold" style="color: var(--color-accent);">{{ fmt(totalVariable) }}</p>
        <p class="text-xs s-faint mt-0.5">{{ variableEntries.length }} lançamento{{ variableEntries.length !== 1 ? 's' : '' }}</p>
      </div>
      <div class="card p-4">
        <p class="text-xs s-muted mb-1">Total — {{ selectedLabel }}</p>
        <p class="text-xl font-bold s-text">{{ fmt(totalIncome) }}</p>
        <p v-if="totalFixed > 0 && totalVariable > 0" class="text-xs s-faint mt-0.5">
          fixa + variável
        </p>
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-2">

      <!-- ── Entradas Fixas no mês ────────────────────────────────────────── -->
      <div>
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-sm font-semibold s-text">Entradas Fixas — {{ selectedLabel }}</h2>
          <span class="text-xs s-faint">aplica do mês cadastrado em diante</span>
        </div>

        <div v-if="fixedInMonth.length === 0" class="card p-5 text-center">
          <p class="text-sm s-muted">Nenhuma entrada fixa ativa para este mês.</p>
          <p class="text-xs s-faint mt-1">Templates cadastrados com data anterior aparecem aqui.</p>
        </div>

        <div v-else class="flex flex-col gap-2">
          <div
            v-for="t in fixedInMonth" :key="t.id"
            class="card p-3 flex items-center justify-between gap-3"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-2 h-2 rounded-full flex-shrink-0" style="background-color: var(--color-success);" />
              <div class="min-w-0">
                <p class="text-sm font-medium s-text truncate">{{ t.name }}</p>
                <p v-if="t.person" class="text-xs s-faint">{{ t.person }}</p>
              </div>
            </div>
            <span class="text-sm font-semibold flex-shrink-0" style="color: var(--color-success);">
              {{ fmt(t.amount) }}
            </span>
          </div>
          <div class="flex justify-between items-center px-3 pt-1">
            <span class="text-xs s-muted font-medium">Subtotal fixas</span>
            <span class="text-sm font-bold" style="color: var(--color-success);">{{ fmt(totalFixed) }}</span>
          </div>
        </div>
      </div>

      <!-- ── Entradas Variáveis no mês (inline) ────────────────────────────── -->
      <div>
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-sm font-semibold s-text">Entradas Variáveis — {{ selectedLabel }}</h2>
          <span class="text-xs s-faint">hora extra, bico, devolução…</span>
        </div>

        <div class="flex flex-col gap-2">
          <!-- Lista de entradas -->
          <div
            v-for="entry in variableEntries" :key="entry.id"
            class="card p-3 flex items-center justify-between gap-3"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-2 h-2 rounded-full flex-shrink-0" style="background-color: var(--color-accent);" />
              <div class="min-w-0">
                <p class="text-sm font-medium s-text truncate">{{ entry.name }}</p>
                <p v-if="entry.person || entry.note" class="text-xs s-faint truncate">
                  {{ [entry.person, entry.note].filter(Boolean).join(' · ') }}
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
              <span class="text-sm font-semibold" style="color: var(--color-accent);">{{ fmt(entry.amount) }}</span>
              <button
                @click="removeEntry(entry.id)"
                class="w-6 h-6 flex items-center justify-center rounded-md transition-colors s-faint"
                @mouseenter="($el as HTMLElement).style.color = 'var(--color-danger)'"
                @mouseleave="($el as HTMLElement).style.color = ''"
                title="Remover"
              >
                <svg style="width: 0.875rem; height: 0.875rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <!-- Linha inline para adicionar -->
          <div
            v-if="addingEntry"
            class="card p-2 flex items-center gap-2"
            style="border-color: var(--color-accent-dim);"
          >
            <input
              ref="inlineNameRef"
              v-model="inlineEntry.name"
              class="input flex-1 text-sm"
              style="min-width: 0;"
              placeholder="Descrição (ex: hora extra)…"
              @keydown.enter.prevent="saveInlineEntry"
              @keydown.esc.prevent="cancelInlineEntry"
            />
            <input
              v-model="inlineEntry.amount"
              class="input text-sm"
              style="width: 7rem;"
              type="number" step="0.01" placeholder="Valor"
              @keydown.enter.prevent="saveInlineEntry"
              @keydown.esc.prevent="cancelInlineEntry"
            />
            <input
              v-model="inlineEntry.person"
              class="input text-sm"
              style="width: 5rem;"
              placeholder="Pessoa"
              @keydown.enter.prevent="saveInlineEntry"
              @keydown.esc.prevent="cancelInlineEntry"
            />
            <button
              @click="saveInlineEntry"
              class="btn btn-primary"
              style="padding: 0.375rem 0.625rem; font-size: 0.75rem;"
              title="Salvar (Enter)"
            >✓</button>
            <button
              @click="cancelInlineEntry"
              class="btn btn-ghost"
              style="padding: 0.375rem 0.625rem; font-size: 0.75rem;"
              title="Cancelar (Esc)"
            >✕</button>
          </div>

          <!-- Botão adicionar -->
          <button
            v-if="!addingEntry"
            @click="startAddEntry"
            class="flex items-center gap-2 p-3 rounded-xl border border-dashed text-sm transition-colors"
            style="border-color: var(--color-border); color: var(--color-text-faint);"
            @mouseenter="($el as HTMLElement).style.borderColor = 'var(--color-accent)'; ($el as HTMLElement).style.color = 'var(--color-accent)'"
            @mouseleave="($el as HTMLElement).style.borderColor = 'var(--color-border)'; ($el as HTMLElement).style.color = 'var(--color-text-faint)'"
          >
            <svg style="width: 1rem; height: 1rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Adicionar lançamento variável
          </button>

          <!-- Subtotal -->
          <div v-if="variableEntries.length > 0" class="flex justify-between items-center px-3 pt-1">
            <span class="text-xs s-muted font-medium">Subtotal variáveis</span>
            <span class="text-sm font-bold" style="color: var(--color-accent);">{{ fmt(totalVariable) }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Gestão de Templates ─────────────────────────────────────────────── -->
    <div class="mt-8">
      <div class="flex items-center justify-between mb-3">
        <div>
          <h2 class="text-base font-semibold s-text">Todas as Entradas Fixas</h2>
          <p class="text-xs s-muted mt-0.5">Salário, freelance, aluguel recebido, etc.</p>
        </div>
        <span class="text-sm s-muted">
          Ativas: <span class="font-semibold" style="color: var(--color-success);">{{ fmt(totalAllActive) }}</span>/mês
        </span>
      </div>

      <div v-if="allTemplates.length === 0" class="card p-8 text-center">
        <svg class="mx-auto mb-3 s-faint" style="width: 2.5rem; height: 2.5rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p class="text-sm s-muted">Nenhuma entrada fixa cadastrada.</p>
        <p class="text-xs s-faint mt-1">Cadastre salários, aluguéis recebidos, pensões, etc.</p>
        <button @click="openNewTemplate" class="btn btn-primary text-sm mt-4">
          + Cadastrar entrada fixa
        </button>
      </div>

      <div v-else class="flex flex-col gap-2">
        <div v-for="t in allTemplates" :key="t.id" class="card p-3">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <button
                @click="store.toggleIncomeTemplate(t.id)"
                class="toggle flex-shrink-0"
                :style="t.active ? 'background-color: var(--color-success);' : ''"
              >
                <span :style="t.active ? 'transform: translateX(1rem)' : ''" />
              </button>
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-medium s-text">{{ t.name }}</span>
                  <span v-if="t.person" class="badge text-xs">{{ t.person }}</span>
                  <span v-if="!t.active" class="text-xs s-faint">(inativo)</span>
                </div>
                <p class="text-xs s-faint mt-0.5">
                  A partir de {{ t.startMonthKey }}
                  <span v-if="t.note"> · {{ t.note }}</span>
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
              <span
                class="text-sm font-semibold"
                :style="t.active ? 'color: var(--color-success);' : 'color: var(--color-text-faint);'"
              >{{ fmt(t.amount) }}</span>
              <button
                @click="openEditTemplate(t)"
                class="w-7 h-7 flex items-center justify-center rounded-md transition-colors s-faint"
                @mouseenter="($el as HTMLElement).style.color = 'var(--color-text)'"
                @mouseleave="($el as HTMLElement).style.color = ''"
                title="Editar"
              >
                <svg style="width: 0.875rem; height: 0.875rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </button>
              <button
                @click="store.removeIncomeTemplate(t.id)"
                class="w-7 h-7 flex items-center justify-center rounded-md transition-colors s-faint"
                @mouseenter="($el as HTMLElement).style.color = 'var(--color-danger)'"
                @mouseleave="($el as HTMLElement).style.color = ''"
                title="Excluir"
              >
                <svg style="width: 0.875rem; height: 0.875rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Modal: Template de entrada fixa ───────────────────────────────── -->
    <BaseModal
      :open="showTemplateModal"
      :title="editingTemplateId ? 'Editar Entrada Fixa' : 'Nova Entrada Fixa'"
      max-width="28rem"
      @close="showTemplateModal = false"
      @confirm="saveTemplate"
    >
      <div class="flex flex-col gap-4">
        <div>
          <label class="label">Nome</label>
          <ComboBox
            v-model="templateForm.name"
            :options="INCOME_NAME_OPTIONS"
            allow-create
            create-label="Criar"
            placeholder="Salário, Freelance, Aluguel recebido…"
            @create="(name: string) => templateForm.name = name"
          />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Valor (R$)</label>
            <input
              v-model="templateForm.amount"
              class="input" type="number" min="0" step="0.01" placeholder="0,00"
              @keydown.enter.prevent="saveTemplate"
            />
          </div>
          <div>
            <label class="label">Pessoa (opcional)</label>
            <input v-model="templateForm.person" class="input" placeholder="mk, ange…" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">A partir de (AAAA-MM)</label>
            <input v-model="templateForm.startMonthKey" class="input" placeholder="2025-01" />
          </div>
          <div>
            <label class="label">Obs (opcional)</label>
            <input v-model="templateForm.note" class="input" placeholder="Nota livre" @keydown.enter.prevent="saveTemplate" />
          </div>
        </div>
        <div class="flex items-center gap-3">
          <button
            @click="templateForm.active = !templateForm.active"
            class="toggle flex-shrink-0"
            :style="templateForm.active ? 'background-color: var(--color-success);' : ''"
          >
            <span :style="templateForm.active ? 'transform: translateX(1rem)' : ''" />
          </button>
          <span class="text-sm s-muted">Ativo — aplica do mês indicado em diante, nunca retroativamente</span>
        </div>

        <div class="flex justify-end gap-2 pt-1">
          <button @click="showTemplateModal = false" class="btn btn-ghost text-sm">Cancelar</button>
          <button @click="saveTemplate" class="btn btn-primary text-sm">
            {{ editingTemplateId ? 'Salvar' : 'Cadastrar' }}
          </button>
        </div>
      </div>
    </BaseModal>
  </div>
</template>
