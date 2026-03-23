<script setup lang="ts">
import type { Expense, Category, ExpenseTag } from '~/stores/finance'
import { useFinanceStore } from '~/stores/finance'
import { EXPENSE_TAG_META } from '~/utils/expenseTags'

const props = defineProps<{ expense: Expense; monthKey: string }>()
const store = useFinanceStore()

const editing = ref(false)
const editForm = reactive({ amount: props.expense.amount, note: props.expense.note || '' })

function saveEdit() {
  store.updateExpense(props.monthKey, props.expense.id, {
    amount: Number(editForm.amount),
    note: editForm.note || undefined,
  })
  editing.value = false
}
function cancelEdit() {
  editForm.amount = props.expense.amount
  editForm.note = props.expense.note || ''
  editing.value = false
}

const subtitle = computed(() => {
  const parts: string[] = []
  if (props.expense.cardId) {
    const label = store.cardLabel(props.expense.cardId)
    if (label) parts.push(`💳 ${label}`)
  }
  if (props.expense.lenderType === 'person' && props.expense.lenderName)
    parts.push(`👤 ${props.expense.lenderName}`)
  else if (props.expense.lenderType === 'card' && props.expense.lenderCardId)
    parts.push(`💳 ${store.cardLabel(props.expense.lenderCardId)}`)
  else if (props.expense.lenderType === 'other' && props.expense.lenderName)
    parts.push(`🏦 ${props.expense.lenderName}`)
  if (props.expense.installmentCurrent && props.expense.installmentTotal)
    parts.push(`parcela ${props.expense.installmentCurrent}/${props.expense.installmentTotal}`)
  if (props.expense.person && !props.expense.cardId) parts.push(props.expense.person)
  return parts.join(' · ')
})

const catColor: Record<Category, string> = {
  cards:    'var(--color-cards)',
  fixed:    'var(--color-fixed)',
  loans:    'var(--color-loans)',
  variable: 'var(--color-variable)',
}

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// ─── Sub-entries (accumulated) ────────────────────────────────────────────────

const hasEntries = computed(() => !!props.expense.entries && props.expense.entries.length > 0)
const showEntries = ref(false)
const canAddEntries = computed(() => props.expense.category === 'variable' || hasEntries.value)
const expenseTags = computed(() => props.expense.tags || [])
const expenseTagOptions = Object.values(EXPENSE_TAG_META)

// Inline add sub-entry
const addingSubEntry = ref(false)
const subEntry = reactive({ amount: '', note: '' })
const subAmountRef = ref<HTMLInputElement | null>(null)

function startAddSubEntry() {
  subEntry.amount = ''
  subEntry.note = ''
  addingSubEntry.value = true
  showEntries.value = true
  nextTick(() => subAmountRef.value?.focus())
}

function saveSubEntry() {
  const amount = parseFloat(subEntry.amount)
  if (!amount || amount <= 0) return
  store.addExpenseEntry(props.monthKey, props.expense.id, {
    amount,
    note: subEntry.note.trim() || undefined,
  })
  subEntry.amount = ''
  subEntry.note = ''
  nextTick(() => subAmountRef.value?.focus())
}

function cancelSubEntry() {
  addingSubEntry.value = false
}

function removeSubEntry(entryId: string) {
  store.removeExpenseEntry(props.monthKey, props.expense.id, entryId)
}

function fmtDate(d?: string) {
  if (!d) return ''
  const [, m, day] = d.split('-')
  return `${day}/${m}`
}

function toggleTag(tag: ExpenseTag) {
  const nextTags = expenseTags.value.includes(tag)
    ? expenseTags.value.filter(item => item !== tag)
    : [...expenseTags.value, tag]

  store.setExpenseTags(props.monthKey, props.expense.id, nextTags)
}
</script>

<template>
  <div class="expense_item">
    <div
      class="expense_item_row flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all"
      :style="{
        backgroundColor: 'var(--color-surface)',
        borderColor: `color-mix(in srgb, ${catColor[expense.category]} 25%, var(--color-border))`,
        opacity: expense.paid ? '0.55' : '1',
      }"
    >
      <!-- Paid toggle -->
      <button
        @click="store.togglePaid(monthKey, expense.id)"
        class="flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all"
        :style="{
          borderColor: expense.paid ? catColor[expense.category] : 'var(--color-border-2)',
          backgroundColor: expense.paid ? catColor[expense.category] : 'transparent',
        }"
      >
        <svg v-if="expense.paid" class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3">
          <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </button>

      <!-- Edit mode -->
      <template v-if="editing">
        <div class="flex-1 flex flex-wrap gap-2 items-center">
          <input v-model.number="editForm.amount" class="input w-28 h-7 text-xs py-1" type="number" @keydown.enter.prevent="saveEdit" @keydown.esc.prevent="cancelEdit" />
          <input v-model="editForm.note" class="input flex-1 min-w-24 h-7 text-xs py-1" placeholder="Obs" @keydown.enter.prevent="saveEdit" @keydown.esc.prevent="cancelEdit" />
          <div class="flex gap-1">
            <button @click="saveEdit" class="btn-primary h-7 text-xs px-2 py-0">Salvar</button>
            <button @click="cancelEdit" class="btn-ghost h-7 text-xs px-2 py-0">✕</button>
          </div>
        </div>
      </template>

      <!-- Display mode -->
      <template v-else>
        <div class="expense_item_content flex-1 min-w-0">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="expense_item_title text-sm font-medium leading-tight" :class="expense.paid ? 'line-through s-faint' : 's-text'">
              {{ expense.name }}
            </span>
            <span v-if="expense.note" class="text-xs italic s-warning">{{ expense.note }}</span>
            <!-- Badge de sub-entries count -->
            <span
              v-if="hasEntries"
              class="expense_item_entry_count text-xs px-1.5 py-0.5 rounded-md cursor-pointer transition-colors"
              style="background-color: var(--color-surface-2); color: var(--color-text-muted);"
              @click="showEntries = !showEntries"
            >
              {{ expense.entries!.length }}x
            </span>
          </div>
          <div v-if="subtitle" class="text-xs s-faint mt-0.5">{{ subtitle }}</div>
          <div class="expense_item_tags">
            <button
              v-for="tagMeta in expenseTagOptions"
              :key="tagMeta.id"
              type="button"
              class="expense_item_tag"
              :class="expenseTags.includes(tagMeta.id) ? tagMeta.toneClass : 'surface-panel'"
              @click="toggleTag(tagMeta.id)"
            >
              {{ tagMeta.label }}
            </button>
          </div>
        </div>

        <span class="expense_item_amount font-mono text-sm font-semibold flex-shrink-0" :class="expense.paid ? 's-faint' : 's-text'">
          {{ fmt(expense.amount) }}
        </span>

        <div class="expense_item_actions flex gap-0.5 flex-shrink-0">
          <!-- Add sub-entry (variáveis) -->
          <button
            v-if="canAddEntries"
            @click="startAddSubEntry"
            class="p-1 rounded transition-colors s-faint hover:s-accent"
            title="Adicionar sub-lançamento"
          >
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </button>
          <button @click="editing = true" class="p-1 rounded transition-colors s-faint hover:s-text hover:s-surface-2">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button @click="store.removeExpense(monthKey, expense.id)" class="p-1 rounded transition-colors s-faint hover:s-danger">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </template>
    </div>

    <!-- Sub-entries list (expanded) -->
    <div
      v-if="(showEntries || addingSubEntry) && (hasEntries || addingSubEntry)"
      class="expense_item_entries ml-8 mt-1 space-y-1"
    >
      <div
        v-for="entry in expense.entries" :key="entry.id"
        class="expense_item_entry flex items-center gap-2 py-1 px-2 rounded text-xs group"
        style="background-color: var(--color-surface);"
      >
        <span class="s-faint">└</span>
        <span class="font-mono font-semibold s-text">{{ fmt(entry.amount) }}</span>
        <span v-if="entry.note" class="s-muted truncate flex-1">{{ entry.note }}</span>
        <span v-else class="flex-1" />
        <span v-if="entry.date" class="s-faint">{{ fmtDate(entry.date) }}</span>
        <button
          @click="removeSubEntry(entry.id)"
          class="w-4 h-4 flex items-center justify-center rounded opacity-0 group-hover:opacity-100 transition-opacity s-faint hover:s-danger"
        >
          <svg style="width: 0.625rem; height: 0.625rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Inline add sub-entry -->
      <div v-if="addingSubEntry" class="expense_item_entry_add flex items-center gap-2 py-1 px-2">
        <span class="s-faint text-xs">└</span>
        <input
          ref="subAmountRef"
          v-model="subEntry.amount"
          class="input text-xs"
          style="width: 5rem; height: 1.625rem; font-size: 0.75rem;"
          type="number" step="0.01" placeholder="R$ 0,00"
          @keydown.enter.prevent="saveSubEntry"
          @keydown.esc.prevent="cancelSubEntry"
        />
        <input
          v-model="subEntry.note"
          class="input flex-1 text-xs"
          style="min-width: 0; height: 1.625rem; font-size: 0.75rem;"
          placeholder="Nota (ex: aeroporto, shopping…)"
          @keydown.enter.prevent="saveSubEntry"
          @keydown.esc.prevent="cancelSubEntry"
        />
        <button
          @click="saveSubEntry"
          class="flex-shrink-0 w-5 h-5 rounded flex items-center justify-center"
          style="background-color: var(--color-accent); color: #fff; font-size: 0.625rem;"
        >✓</button>
        <button
          @click="cancelSubEntry"
          class="flex-shrink-0 w-5 h-5 rounded flex items-center justify-center s-faint"
          style="background-color: var(--color-surface-2); font-size: 0.625rem;"
        >✕</button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.expense_item_content {
  display: grid;
  gap: 0.35rem;
}

.expense_item_tags {
  display: flex;
  gap: 0.35rem;
  flex-wrap: wrap;
  margin-top: 0.1rem;
}

.expense_item_tag {
  border: none;
  padding: 0.22rem 0.5rem;
  border-radius: 999px;
  font-size: 0.67rem;
  font-weight: 700;
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.expense_item_tag:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

.expense_item_actions > button:hover,
.expense_item_entry_count:hover {
  background-color: var(--color-surface-2);
}

@media (max-width: 767px) {
  .expense_item_row {
    align-items: flex-start;
  }

  .expense_item_actions {
    flex-direction: column;
  }
}
</style>
