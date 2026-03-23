<script setup lang="ts">
import type { Category, ExpenseTag, LoanLenderType } from '~/stores/finance'
import { useFinanceStore } from '~/stores/finance'
import { EXPENSE_TAG_META, suggestExpenseTags } from '~/utils/expenseTags'

const props = defineProps<{ monthKey: string; initialCategory?: Category }>()
const emit = defineEmits<{ close: [] }>()
const store = useFinanceStore()

const CATEGORIES: Category[] = ['cards', 'fixed', 'loans', 'variable']
const catMeta: Record<Category, { label: string; icon: string }> = {
  cards: { label: 'Cartões', icon: '💳' }, fixed: { label: 'Fixos', icon: '🏠' },
  loans: { label: 'Empréstimos', icon: '📋' }, variable: { label: 'Gastos', icon: '🛒' },
}
const lenderTypes: { value: LoanLenderType; label: string; icon: string }[] = [
  { value: 'person', label: 'Pessoa', icon: '👤' },
  { value: 'card',   label: 'Cartão', icon: '💳' },
  { value: 'other',  label: 'Outro',  icon: '🏦' },
]

const form = reactive({
  category: (props.initialCategory || 'cards') as Category,
  amount: '' as string | number, paid: false, note: '',
  cardId: '', accountName: '',
  lenderType: 'person' as LoanLenderType, lenderCardId: '', lenderName: '',
  installmentCurrent: '' as string | number, installmentTotal: '' as string | number,
  name: '', person: '',
})

watch(() => props.initialCategory, (v) => { if (v) form.category = v })

const cardOptions = computed(() => store.cards.map(c => ({ id: c.id, label: c.name, sublabel: c.person })))
const fixedOptions = computed(() => {
  const names = new Set(['Luz','Água','Internet','Aluguel','Gatas','Condomínio','IPTU','Gás','Academia',
    ...store.templates.filter(t => t.category === 'fixed' && t.accountName).map(t => t.accountName!)])
  return [...names].map(n => ({ id: n, label: n }))
})

function onCardCreated(name: string) {
  const parts = name.trim().split(' ')
  const person = parts.length > 1 ? parts.pop() : undefined
  const card = store.addCard({ name: parts.join(' '), person })
  form.cardId = card.id
}
function onLenderCardCreated(name: string) {
  const parts = name.trim().split(' ')
  const person = parts.length > 1 ? parts.pop() : undefined
  const card = store.addCard({ name: parts.join(' '), person })
  form.lenderCardId = card.id
}

const expenseName = computed(() => {
  if (form.category === 'cards') return store.cardLabel(form.cardId) || 'Cartão'
  if (form.category === 'fixed') return form.accountName || 'Fixo'
  if (form.category === 'loans') {
    if (form.lenderType === 'card') return `Empréstimo ${store.cardLabel(form.lenderCardId)}`.trim()
    return form.lenderName || 'Empréstimo'
  }
  return form.name || 'Gasto'
})

const formValid = computed(() => {
  if (!form.amount) return false
  if (form.category === 'cards') return !!form.cardId
  if (form.category === 'fixed') return !!form.accountName
  if (form.category === 'loans') return form.lenderType === 'card' ? !!form.lenderCardId : !!form.lenderName
  return !!form.name
})

const suggestedTags = computed<ExpenseTag[]>(() =>
  suggestExpenseTags({
    name: expenseName.value,
    category: form.category,
    note: form.note || undefined,
  }),
)

function submit() {
  if (!formValid.value) return
  const base = {
    name: expenseName.value,
    amount: Number(form.amount),
    category: form.category,
    paid: form.paid,
    note: form.note || undefined,
    tags: suggestedTags.value,
  }
  let extra: Record<string, any> = {}
  if (form.category === 'cards') extra = { cardId: form.cardId }
  else if (form.category === 'loans') extra = {
    lenderType: form.lenderType,
    lenderCardId: form.lenderType === 'card' ? form.lenderCardId : undefined,
    lenderName: form.lenderType !== 'card' ? form.lenderName : undefined,
    installmentCurrent: form.installmentCurrent ? Number(form.installmentCurrent) : undefined,
    installmentTotal: form.installmentTotal ? Number(form.installmentTotal) : undefined,
  }
  else if (form.category === 'variable') extra = { person: form.person || undefined }
  store.addExpense(props.monthKey, { ...base, ...extra })
  emit('close')
}
</script>

<template>
  <div class="modal-backdrop">
    <div class="modal-center" @click.self="emit('close')">
    <div class="modal-dialog max-w-lg">
      <div class="modal-header">
        <span>Adicionar lançamento</span>
        <button @click="emit('close')" class="s-faint hover:s-text transition-colors">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div class="modal-body space-y-5">
        <!-- Category -->
        <div>
          <label class="label">Categoria</label>
          <div class="grid grid-cols-4 gap-2">
            <button
              v-for="cat in CATEGORIES" :key="cat"
              @click="form.category = cat"
              class="flex flex-col items-center gap-1 py-2.5 rounded-lg border text-xs font-medium transition-all"
              :style="form.category === cat
                ? 'border-color: var(--color-accent); background-color: var(--color-accent-dim); color: var(--color-accent);'
                : 'border-color: var(--color-border); background-color: var(--color-surface-2); color: var(--color-text-muted);'"
            >
              <span class="text-base">{{ catMeta[cat].icon }}</span>
              <span>{{ catMeta[cat].label }}</span>
            </button>
          </div>
        </div>

        <!-- CARTÕES -->
        <template v-if="form.category === 'cards'">
          <div><label class="label">Cartão</label>
            <ComboBox v-model="form.cardId" :options="cardOptions" placeholder="Selecionar cartão..." :allow-create="true" create-label="Criar cartão" @create="onCardCreated" />
          </div>
          <div><label class="label">Valor da fatura (R$)</label>
            <input v-model="form.amount" class="input" type="number" step="0.01" placeholder="0,00" />
          </div>
        </template>

        <!-- FIXOS -->
        <template v-else-if="form.category === 'fixed'">
          <div><label class="label">Conta</label>
            <ComboBox v-model="form.accountName" :options="fixedOptions" placeholder="Luz, Água, Aluguel..." :allow-create="true" create-label="Criar conta" @create="n => form.accountName = n" />
          </div>
          <div><label class="label">Valor (R$)</label>
            <input v-model="form.amount" class="input" type="number" step="0.01" placeholder="0,00" />
          </div>
        </template>

        <!-- EMPRÉSTIMOS -->
        <template v-else-if="form.category === 'loans'">
          <div>
            <label class="label">Tipo de credor</label>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="lt in lenderTypes" :key="lt.value"
                @click="form.lenderType = lt.value"
                class="flex flex-col items-center gap-1 py-2.5 rounded-lg border text-xs font-medium transition-all"
                :style="form.lenderType === lt.value
                  ? 'border-color: var(--color-loans); background-color: color-mix(in srgb, var(--color-loans) 12%, transparent); color: var(--color-loans);'
                  : 'border-color: var(--color-border); background-color: var(--color-surface-2); color: var(--color-text-muted);'"
              >
                <span class="text-base">{{ lt.icon }}</span><span>{{ lt.label }}</span>
              </button>
            </div>
          </div>
          <div v-if="form.lenderType === 'card'">
            <label class="label">Cartão credor</label>
            <ComboBox v-model="form.lenderCardId" :options="cardOptions" placeholder="Selecionar cartão..." :allow-create="true" create-label="Criar cartão" @create="onLenderCardCreated" />
          </div>
          <div v-else>
            <label class="label">{{ form.lenderType === 'person' ? 'Nome da pessoa' : 'Instituição / descrição' }}</label>
            <input v-model="form.lenderName" class="input" :placeholder="form.lenderType === 'person' ? 'Tony, João...' : 'Banco X, Óculos...'" />
          </div>
          <div><label class="label">Valor da parcela (R$)</label>
            <input v-model="form.amount" class="input" type="number" step="0.01" placeholder="0,00" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div><label class="label">Parcela atual</label>
              <input v-model="form.installmentCurrent" class="input" type="number" placeholder="1" />
            </div>
            <div><label class="label">Total parcelas</label>
              <input v-model="form.installmentTotal" class="input" type="number" placeholder="12" />
            </div>
          </div>
        </template>

        <!-- GASTOS -->
        <template v-else>
          <div class="grid grid-cols-3 gap-3">
            <div class="col-span-2"><label class="label">Descrição</label>
              <input v-model="form.name" class="input" placeholder="Mercado, Combustível..." />
            </div>
            <div><label class="label">Pessoa</label>
              <input v-model="form.person" class="input" placeholder="mk, ange..." />
            </div>
          </div>
          <div><label class="label">Valor (R$)</label>
            <input v-model="form.amount" class="input" type="number" step="0.01" placeholder="0,00" />
          </div>
        </template>

        <!-- Obs -->
        <div><label class="label">Observação <span class="s-faint font-normal">(opcional)</span></label>
          <input v-model="form.note" class="input" placeholder="falta, parcela 2/6..." />
        </div>

        <div v-if="suggestedTags.length > 0" class="expense_modal_tags soft-accent-subtle">
          <p class="expense_modal_tags_label">Tags sugeridas</p>
          <div class="expense_modal_tags_list">
            <span
              v-for="tag in suggestedTags"
              :key="tag"
              class="expense_modal_tag"
              :class="EXPENSE_TAG_META[tag].toneClass"
            >
              {{ EXPENSE_TAG_META[tag].label }}
            </span>
          </div>
        </div>

        <!-- Paid toggle -->
        <label class="flex items-center gap-3 cursor-pointer pt-1 border-t s-border">
          <button
            class="toggle" :class="{ active: form.paid }"
            @click="form.paid = !form.paid" type="button"
          >
            <div class="toggle-thumb" />
          </button>
          <span class="text-sm s-text-2">Marcar como pago</span>
        </label>

        <!-- Actions -->
        <div class="flex gap-3">
          <button @click="emit('close')" class="btn-ghost flex-1 justify-center">Cancelar</button>
          <button @click="submit" class="btn-primary flex-1 justify-center" :disabled="!formValid">Adicionar</button>
        </div>
      </div>
    </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.expense_modal_tags {
  display: grid;
  gap: 0.45rem;
  padding: 0.85rem 0.95rem;
  border-radius: 1rem;
}

.expense_modal_tags_label {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--color-text);
}

.expense_modal_tags_list {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.expense_modal_tag {
  padding: 0.28rem 0.6rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 600;
}
</style>
