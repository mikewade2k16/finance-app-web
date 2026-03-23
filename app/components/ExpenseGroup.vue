<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'
import type { Category, Expense, RecurringVariableSuggestion } from '~/stores/finance'

const props = withDefaults(defineProps<{
  category: Category
  expenses: Expense[]
  monthKey: string
  suggestions?: RecurringVariableSuggestion[]
}>(), {
  suggestions: () => [],
})

const emit = defineEmits<{ add: [category: Category] }>()
const store = useFinanceStore()

const meta: Record<Category, { label: string; icon: string; colorVar: string }> = {
  cards: { label: 'Cartoes', icon: '💳', colorVar: 'var(--color-cards)' },
  fixed: { label: 'Fixos', icon: '🏠', colorVar: 'var(--color-fixed)' },
  loans: { label: 'Emprestimos', icon: '📋', colorVar: 'var(--color-loans)' },
  variable: { label: 'Gastos', icon: '🛒', colorVar: 'var(--color-variable)' },
}

const total = computed(() => props.expenses.reduce((sum, expense) => sum + expense.amount, 0))
const paidTotal = computed(() => props.expenses.filter(expense => expense.paid).reduce((sum, expense) => sum + expense.amount, 0))

function fmt(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function applySuggestion(name: string) {
  store.applyVariableSuggestion(props.monthKey, name)
}

function dismissSuggestion(name: string) {
  store.dismissVariableSuggestion(props.monthKey, name)
}
</script>

<template>
  <div class="expense_group card">
    <div
      class="expense_group_header flex items-center justify-between mb-3 pb-2 border-b"
      :style="{ borderColor: `color-mix(in srgb, ${meta[category].colorVar} 35%, var(--color-border))` }"
    >
      <div class="expense_group_header_main flex items-center gap-2">
        <span class="text-lg">{{ meta[category].icon }}</span>
        <span class="expense_group_title font-semibold text-base" :style="{ color: meta[category].colorVar }">
          {{ meta[category].label }}
        </span>
        <span class="badge-count">{{ expenses.length }}</span>
      </div>

      <div class="expense_group_header_actions flex items-center gap-3">
        <div class="expense_group_total text-right">
          <div class="expense_group_total_value font-mono font-bold text-base" :style="{ color: meta[category].colorVar }">
            {{ fmt(total) }}
          </div>
          <div v-if="paidTotal > 0 && paidTotal < total" class="expense_group_total_meta text-xs s-faint">
            pago {{ fmt(paidTotal) }}
          </div>
        </div>

        <button
          class="expense_group_add_button w-7 h-7 rounded-lg flex items-center justify-center transition-colors s-faint hover:s-text hover:s-surface-2"
          type="button"
          @click="emit('add', category)"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>
    </div>

    <div
      v-if="category === 'variable' && suggestions.length > 0"
      class="expense_group_suggestions soft-accent-subtle mb-3"
    >
      <div class="expense_group_suggestions_header">
        <div>
          <p class="expense_group_suggestions_title">Sugestoes recorrentes</p>
          <p class="expense_group_suggestions_text s-muted">
            O historico detectou gastos repetidos para voce aplicar com um clique.
          </p>
        </div>
      </div>

      <div class="expense_group_suggestion_list">
        <div
          v-for="suggestion in suggestions"
          :key="suggestion.name"
          class="expense_group_suggestion surface-panel"
        >
          <div class="expense_group_suggestion_info">
            <p class="expense_group_suggestion_name s-text">{{ suggestion.name }}</p>
            <p class="expense_group_suggestion_meta s-faint">
              media {{ fmt(suggestion.averageAmount) }} · {{ suggestion.occurrences }} meses
            </p>
          </div>

          <div class="expense_group_suggestion_actions">
            <strong class="expense_group_suggestion_value s-accent">{{ fmt(suggestion.suggestedAmount) }}</strong>
            <div class="expense_group_suggestion_buttons">
              <button type="button" class="btn-primary" @click="applySuggestion(suggestion.name)">Aplicar</button>
              <button type="button" class="btn-ghost" @click="dismissSuggestion(suggestion.name)">Ignorar</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="expense_group_items space-y-1.5">
      <ExpenseItem v-for="expense in expenses" :key="expense.id" :expense="expense" :month-key="monthKey" />

      <div v-if="expenses.length === 0" class="expense_group_empty text-center s-faint text-sm py-3">
        Nenhum lancamento
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.expense_group_add_button {
  background-color: var(--color-surface-2);
}

.expense_group_suggestions {
  padding: 0.9rem;
  border-radius: 1rem;
}

.expense_group_suggestions_header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.expense_group_suggestions_title {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--color-text);
}

.expense_group_suggestions_text {
  font-size: 0.75rem;
  margin-top: 0.15rem;
}

.expense_group_suggestion_list {
  display: grid;
  gap: 0.6rem;
}

.expense_group_suggestion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem;
  padding: 0.8rem;
  border-radius: 0.9rem;
}

.expense_group_suggestion_name {
  font-size: 0.92rem;
  font-weight: 600;
}

.expense_group_suggestion_meta {
  font-size: 0.74rem;
  margin-top: 0.2rem;
}

.expense_group_suggestion_actions {
  display: flex;
  align-items: flex-end;
  gap: 0.75rem;
  justify-content: flex-end;
}

.expense_group_suggestion_value {
  font-family: var(--font-mono, monospace);
  white-space: nowrap;
}

.expense_group_suggestion_buttons {
  display: flex;
  gap: 0.45rem;
}

@media (max-width: 767px) {
  .expense_group_suggestion {
    flex-direction: column;
    align-items: stretch;
  }

  .expense_group_suggestion_actions {
    flex-direction: column;
    align-items: stretch;
  }

  .expense_group_suggestion_buttons {
    width: 100%;
  }

  .expense_group_suggestion_buttons :deep(.btn-primary),
  .expense_group_suggestion_buttons :deep(.btn-ghost) {
    flex: 1;
    justify-content: center;
  }
}
</style>
