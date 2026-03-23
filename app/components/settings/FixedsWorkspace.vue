<script setup lang="ts">
import type { Category, FixedTemplate, LoanLenderType } from '~/stores/finance'
import { useFinanceStore } from '~/stores/finance'

const store = useFinanceStore()

onMounted(() => store.loadFromStorage())

const CATEGORIES: Category[] = ['cards', 'fixed', 'loans', 'variable']
const categoryInfo: Record<Category, { label: string; description: string; colorVar: string }> = {
  cards: {
    label: 'Cartoes',
    description: 'Faturas que entram nos meses como base do ciclo.',
    colorVar: 'var(--color-cards)',
  },
  fixed: {
    label: 'Fixos',
    description: 'Contas recorrentes como aluguel, agua, internet e seguros.',
    colorVar: 'var(--color-fixed)',
  },
  loans: {
    label: 'Emprestimos',
    description: 'Parcelamentos e dividas que precisam ser acompanhados mes a mes.',
    colorVar: 'var(--color-loans)',
  },
  variable: {
    label: 'Variaveis recorrentes',
    description: 'Bases recorrentes usadas como estimativa de gastos variaveis.',
    colorVar: 'var(--color-variable)',
  },
}

const COMMON_FIXED = ['Luz', 'Agua', 'Internet', 'Aluguel', 'Condominio', 'Gas', 'Streaming', 'Academia', 'Seguro']
const LOAN_LENDER_TYPES: { value: LoanLenderType; label: string }[] = [
  { value: 'person', label: 'Pessoa' },
  { value: 'card', label: 'Cartao' },
  { value: 'other', label: 'Outro' },
]

const showTemplateForm = ref(false)
const editingTemplateId = ref<string | null>(null)

const form = reactive({
  category: 'fixed' as Category,
  active: true,
  cardId: '',
  amount: '' as string | number,
  person: '',
  accountName: '',
  beneficiary: '',
  dueDay: '' as string | number,
  lenderType: 'person' as LoanLenderType,
  lenderCardId: '',
  lenderName: '',
  totalInstallments: '' as string | number,
  remainingInstallments: '' as string | number,
  startMonthKey: '',
  remainingBalance: '' as string | number,
  monthlyInterestRate: '' as string | number,
  name: '',
  note: '',
})

const now = new Date()
const defaultMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

function fmt(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const cardOptions = computed(() => store.cards.map(card => ({
  id: card.id,
  label: card.name,
  sublabel: card.person,
})))

const lenderCardOptions = computed(() => cardOptions.value)

const fixedNameOptions = computed(() => {
  const names = new Set([
    ...COMMON_FIXED,
    ...store.templates
      .filter(template => template.category === 'fixed' && template.accountName)
      .map(template => template.accountName!),
  ])

  return Array.from(names).map(name => ({
    id: name,
    label: name,
  }))
})

const templatesByCategory = computed(() => {
  const result: Record<Category, FixedTemplate[]> = {
    cards: [],
    fixed: [],
    loans: [],
    variable: [],
  }

  for (const template of store.templates) {
    result[template.category].push(template)
  }

  return result
})

const totalActiveTemplates = computed(() =>
  store.templates.filter(template => template.active).length,
)

const monthlyTemplateTotal = computed(() =>
  store.templates.filter(template => template.active).reduce((sum, template) => sum + template.amount, 0),
)

const fixedsStats = computed(() =>
  CATEGORIES.map((category) => {
    const items = templatesByCategory.value[category]
    const activeItems = items.filter(item => item.active)

    return {
      category,
      label: categoryInfo[category].label,
      count: items.length,
      activeCount: activeItems.length,
      totalAmount: activeItems.reduce((sum, item) => sum + item.amount, 0),
    }
  }),
)

const templateName = computed(() => {
  if (form.category === 'cards') return store.cardLabel(form.cardId) || 'Cartao'
  if (form.category === 'fixed') return form.accountName || 'Fixo'
  if (form.category === 'loans') {
    if (form.lenderType === 'card') return `Emprestimo ${store.cardLabel(form.lenderCardId) || ''}`.trim()
    return form.lenderName || 'Emprestimo'
  }
  return form.name || 'Variavel'
})

function resetForm() {
  form.category = 'fixed'
  form.active = true
  form.cardId = ''
  form.amount = ''
  form.person = ''
  form.accountName = ''
  form.beneficiary = ''
  form.dueDay = ''
  form.lenderType = 'person'
  form.lenderCardId = ''
  form.lenderName = ''
  form.totalInstallments = ''
  form.remainingInstallments = ''
  form.startMonthKey = ''
  form.remainingBalance = ''
  form.monthlyInterestRate = ''
  form.name = ''
  form.note = ''
  editingTemplateId.value = null
}

function closeTemplateForm() {
  showTemplateForm.value = false
  resetForm()
}

function openAddTemplate(category?: Category) {
  resetForm()
  if (category) form.category = category
  showTemplateForm.value = true
}

function openEditTemplate(template: FixedTemplate) {
  editingTemplateId.value = template.id
  form.category = template.category
  form.active = template.active
  form.cardId = template.cardId || ''
  form.amount = template.amount
  form.person = template.person || ''
  form.accountName = template.accountName || ''
  form.beneficiary = template.beneficiary || ''
  form.dueDay = template.dueDay ?? ''
  form.lenderType = template.lenderType || 'person'
  form.lenderCardId = template.lenderCardId || ''
  form.lenderName = template.lenderName || ''
  form.totalInstallments = template.totalInstallments || ''
  form.remainingInstallments = template.remainingInstallments || ''
  form.startMonthKey = template.startMonthKey || ''
  form.remainingBalance = template.remainingBalance ?? ''
  form.monthlyInterestRate = template.monthlyInterestRate ?? ''
  form.name = template.name
  form.note = template.note || ''
  showTemplateForm.value = true
}

const formValid = computed(() => {
  if (!form.amount) return false
  if (form.category === 'cards') return !!form.cardId
  if (form.category === 'fixed') return !!form.accountName
  if (form.category === 'loans') {
    return form.lenderType === 'card'
      ? !!form.lenderCardId
      : !!form.lenderName
  }
  return !!form.name
})

const needsRegisteredCard = computed(() =>
  form.category === 'cards' || (form.category === 'loans' && form.lenderType === 'card'),
)

function submitTemplate() {
  if (!formValid.value) return

  const base = {
    name: templateName.value,
    amount: Number(form.amount),
    category: form.category,
    active: form.active,
    dueDay: form.dueDay !== '' ? Number(form.dueDay) : undefined,
  }

  let extra: Partial<FixedTemplate> = {}

  if (form.category === 'cards') {
    extra = {
      cardId: form.cardId,
      person: form.person || undefined,
    }
  } else if (form.category === 'fixed') {
    extra = {
      accountName: form.accountName,
      beneficiary: form.beneficiary.trim() || undefined,
    }
  } else if (form.category === 'loans') {
    const remainingInstallments = form.remainingInstallments !== ''
      ? Number(form.remainingInstallments)
      : form.totalInstallments
        ? Number(form.totalInstallments)
        : undefined

    extra = {
      lenderType: form.lenderType,
      lenderCardId: form.lenderType === 'card' ? form.lenderCardId : undefined,
      lenderName: form.lenderType !== 'card' ? form.lenderName : undefined,
      totalInstallments: form.totalInstallments ? Number(form.totalInstallments) : undefined,
      remainingInstallments,
      initialRemainingInstallments: remainingInstallments,
      startMonthKey: form.startMonthKey || undefined,
      remainingBalance: form.remainingBalance !== '' ? Number(form.remainingBalance) : undefined,
      monthlyInterestRate: form.monthlyInterestRate !== '' ? Number(form.monthlyInterestRate) : undefined,
      beneficiary: form.beneficiary.trim() || undefined,
    }
  } else {
    extra = {
      note: form.note.trim() || undefined,
    }
  }

  if (editingTemplateId.value) {
    store.updateTemplate(editingTemplateId.value, { ...base, ...extra })
  } else {
    store.addTemplate({ ...base, ...extra })
  }

  closeTemplateForm()
}

function templateSubtitle(template: FixedTemplate): string {
  const parts: string[] = []

  if (template.category === 'cards' && template.cardId) {
    parts.push(store.cardLabel(template.cardId))
  }

  if (template.category === 'fixed' && template.beneficiary) {
    parts.push(template.beneficiary)
  }

  if (template.category === 'loans') {
    if (template.lenderType === 'person' && template.lenderName) parts.push(template.lenderName)
    if (template.lenderType === 'card' && template.lenderCardId) parts.push(store.cardLabel(template.lenderCardId))
    if (template.lenderType === 'other' && template.lenderName) parts.push(template.lenderName)
    if (template.remainingInstallments != null && template.totalInstallments) {
      parts.push(`${template.remainingInstallments}/${template.totalInstallments} parcelas`)
    }
    if (template.remainingBalance != null && template.remainingBalance > 0) {
      parts.push(`saldo ${fmt(template.remainingBalance)}`)
    }
  }

  if (template.category === 'variable' && template.note) {
    parts.push(template.note)
  }

  if (template.dueDay) parts.push(`vence dia ${template.dueDay}`)
  return parts.filter(Boolean).join(' · ')
}

function loanTypeClass(type: LoanLenderType) {
  return form.lenderType === type
    ? 'fixeds_loan_type fixeds_loan_type--active'
    : 'fixeds_loan_type'
}
</script>

<template>
  <div class="grid grid-cols-12 gap-4">
    <!-- Header compacto -->
    <div class="card col-span-12">
      <div class="flex items-start justify-between gap-3 mb-3">
        <div>
          <h1 class="text-xl font-bold s-text">Templates mensais</h1>
          <p class="text-sm s-muted mt-0.5">Base que alimenta novos meses automaticamente.</p>
        </div>
        <button type="button" class="btn-primary text-sm" @click="openAddTemplate()">Novo template</button>
      </div>

      <!-- Stats inline -->
      <div class="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span class="s-muted">
          <strong class="s-text">{{ totalActiveTemplates }}</strong> ativos
        </span>
        <span class="s-muted">
          Carga: <strong class="s-text">{{ fmt(monthlyTemplateTotal) }}</strong>/mes
        </span>
        <span v-for="stat in fixedsStats" :key="stat.category" class="s-faint">
          {{ stat.label }}: <strong :style="{ color: categoryInfo[stat.category].colorVar }">{{ stat.activeCount }}/{{ stat.count }}</strong>
          <span class="s-faint">({{ fmt(stat.totalAmount) }})</span>
        </span>
      </div>
    </div>

    <!-- Categorias -->
    <section
      v-for="category in CATEGORIES" :key="category"
      class="card col-span-3"
    >
      <div class="flex items-center justify-between gap-3 mb-2">
        <h2 class="text-sm font-bold" :style="{ color: categoryInfo[category].colorVar }">
          {{ categoryInfo[category].label }}
        </h2>
        <button type="button" class="btn-ghost text-xs px-2 py-1" @click="openAddTemplate(category)">+ Adicionar</button>
      </div>

      <div v-if="category === 'cards' && store.cards.length === 0"
        class="text-xs px-3 py-2 rounded-lg soft-warning">
        Cadastre ao menos um cartao antes de criar templates de fatura.
      </div>

      <div v-if="templatesByCategory[category].length > 0" class="tpl-list">
        <div
          v-for="template in templatesByCategory[category]"
          :key="template.id"
          class="tpl-row"
        >
          <div
            class="tpl-dot"
            :style="{ backgroundColor: template.active ? categoryInfo[category].colorVar : 'var(--color-text-faint)' }"
          />
          <div class="tpl-info">
            <span class="tpl-name s-text">{{ template.name }}</span>
            <span v-if="templateSubtitle(template)" class="tpl-sub s-faint">{{ templateSubtitle(template) }}</span>
          </div>
          <span class="tpl-amount s-text">{{ fmt(template.amount) }}</span>
          <span class="tpl-status" :class="template.active ? 'tpl-status--on' : 'tpl-status--off'">
            {{ template.active ? 'ativo' : 'off' }}
          </span>
          <div class="tpl-actions">
            <button type="button" @click="openEditTemplate(template)" title="Editar">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button type="button" @click="store.toggleTemplate(template.id)" :title="template.active ? 'Desativar' : 'Ativar'">
              <svg v-if="template.active" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            </button>
            <button type="button" @click="store.removeTemplate(template.id)" title="Remover" class="tpl-action-danger">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </div>
      </div>

      <p v-else class="text-xs s-faint py-3 text-center">Nenhum template nesta categoria.</p>
    </section>

    <!-- Modal de template -->
    <BaseModal
      :open="showTemplateForm"
      :title="editingTemplateId ? 'Editar template' : 'Novo template'"
      max-width="28rem"
      @close="closeTemplateForm"
    >
      <div class="space-y-3">
        <!-- Categoria -->
        <div class="space-y-1">
          <span class="label">Categoria</span>
          <div class="grid grid-cols-4 gap-1.5">
            <button
              v-for="cat in CATEGORIES" :key="cat"
              type="button"
              class="cat-btn"
              :class="{ 'cat-btn--active': form.category === cat }"
              :style="form.category === cat ? `border-color: ${categoryInfo[cat].colorVar}; color: ${categoryInfo[cat].colorVar};` : ''"
              @click="form.category = cat"
            >{{ categoryInfo[cat].label }}</button>
          </div>
        </div>

        <div v-if="needsRegisteredCard && cardOptions.length === 0"
          class="text-xs px-3 py-2 rounded-lg soft-warning">
          Cadastre um cartao em Settings antes.
        </div>

        <!-- Cards -->
        <template v-if="form.category === 'cards'">
          <label class="block space-y-1">
            <span class="label">Cartao</span>
            <ComboBox v-model="form.cardId" :options="cardOptions" placeholder="Selecionar cartao..." />
          </label>
          <label class="block space-y-1">
            <span class="label">Valor da fatura (R$)</span>
            <input v-model="form.amount" class="input" type="number" step="0.01" placeholder="0,00">
          </label>
        </template>

        <!-- Fixed -->
        <template v-else-if="form.category === 'fixed'">
          <label class="block space-y-1">
            <span class="label">Conta</span>
            <ComboBox v-model="form.accountName" :options="fixedNameOptions" placeholder="Luz, Agua, aluguel..."
              :allow-create="true" create-label="Criar conta" @create="(name: string) => { form.accountName = name }" />
          </label>
          <div class="grid grid-cols-3 gap-2">
            <label class="block space-y-1 col-span-1">
              <span class="label">Valor (R$)</span>
              <input v-model="form.amount" class="input" type="number" step="0.01" placeholder="0,00">
            </label>
            <label class="block space-y-1 col-span-1">
              <span class="label">Beneficiario</span>
              <input v-model="form.beneficiary" class="input" placeholder="Edilene...">
            </label>
            <label class="block space-y-1 col-span-1">
              <span class="label">Vencimento</span>
              <input v-model="form.dueDay" class="input" type="number" min="1" max="31" placeholder="Dia">
            </label>
          </div>
        </template>

        <!-- Loans -->
        <template v-else-if="form.category === 'loans'">
          <div class="space-y-1">
            <span class="label">Credor</span>
            <div class="grid grid-cols-3 gap-1.5">
              <button v-for="item in LOAN_LENDER_TYPES" :key="item.value" type="button"
                :class="loanTypeClass(item.value)" @click="form.lenderType = item.value">
                {{ item.label }}
              </button>
            </div>
          </div>
          <label v-if="form.lenderType === 'card'" class="block space-y-1">
            <span class="label">Cartao credor</span>
            <ComboBox v-model="form.lenderCardId" :options="lenderCardOptions" placeholder="Selecionar cartao..." />
          </label>
          <label v-else class="block space-y-1">
            <span class="label">{{ form.lenderType === 'person' ? 'Nome' : 'Instituicao' }}</span>
            <input v-model="form.lenderName" class="input"
              :placeholder="form.lenderType === 'person' ? 'Tony, Joao...' : 'Banco, loja...'">
          </label>
          <div class="grid grid-cols-3 gap-2">
            <label class="block space-y-1">
              <span class="label">Parcela (R$)</span>
              <input v-model="form.amount" class="input" type="number" step="0.01" placeholder="0,00">
            </label>
            <label class="block space-y-1">
              <span class="label">Total parc.</span>
              <input v-model="form.totalInstallments" class="input" type="number" placeholder="12">
            </label>
            <label class="block space-y-1">
              <span class="label">Restantes</span>
              <input v-model="form.remainingInstallments" class="input" type="number" placeholder="8">
            </label>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <label class="block space-y-1">
              <span class="label">Mes inicial</span>
              <input v-model="form.startMonthKey" class="input" :placeholder="defaultMonthKey">
            </label>
            <label class="block space-y-1">
              <span class="label">Vencimento</span>
              <input v-model="form.dueDay" class="input" type="number" min="1" max="31" placeholder="Dia">
            </label>
            <label class="block space-y-1">
              <span class="label">Beneficiario</span>
              <input v-model="form.beneficiary" class="input" placeholder="Quem recebe">
            </label>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <label class="block space-y-1">
              <span class="label">Saldo devedor (R$)</span>
              <input v-model="form.remainingBalance" class="input" type="number" step="0.01" placeholder="5400,00">
            </label>
            <label class="block space-y-1">
              <span class="label">Juros mensal (%)</span>
              <input v-model="form.monthlyInterestRate" class="input" type="number" step="0.01" placeholder="2,50">
            </label>
          </div>
        </template>

        <!-- Variable -->
        <template v-else>
          <div class="grid grid-cols-2 gap-2">
            <label class="block space-y-1">
              <span class="label">Descricao</span>
              <input v-model="form.name" class="input" placeholder="Uber, mercado...">
            </label>
            <label class="block space-y-1">
              <span class="label">Valor estimado (R$)</span>
              <input v-model="form.amount" class="input" type="number" step="0.01" placeholder="0,00">
            </label>
          </div>
          <label class="block space-y-1">
            <span class="label">Observacao</span>
            <input v-model="form.note" class="input" placeholder="Recorrencia, historico...">
          </label>
        </template>

        <!-- Toggle ativo -->
        <label class="flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer" style="background-color: var(--color-surface-2);">
          <input v-model="form.active" type="checkbox" class="rounded">
          <div>
            <strong class="text-sm s-text">Ativo</strong>
            <p class="text-xs s-faint">Entra automaticamente em meses novos.</p>
          </div>
        </label>

        <!-- Acoes -->
        <div class="flex gap-3 pt-1">
          <button type="button" class="btn-ghost flex-1 justify-center" @click="closeTemplateForm">Cancelar</button>
          <button type="button" class="btn-primary flex-1 justify-center" :disabled="!formValid" @click="submitTemplate">
            {{ editingTemplateId ? 'Salvar' : 'Adicionar' }}
          </button>
        </div>
      </div>
    </BaseModal>
  </div>
</template>

<style scoped>
/* Lista de templates */
.tpl-list {
  display: grid;
  gap: 1px;
}

/* Item de template */
.tpl-row {
  position: relative;
  display: grid;
  grid-template-columns: auto 1fr auto auto;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.5rem;
  border-radius: 0.375rem;
  transition: background-color 0.1s;
}
.tpl-row:hover {
  background-color: var(--color-surface-2);
}

.tpl-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.tpl-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.tpl-name {
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tpl-sub {
  font-size: 0.6875rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.2;
}

.tpl-amount {
  font-size: 0.75rem;
  font-weight: 700;
  font-family: var(--font-mono, monospace);
  white-space: nowrap;
  flex-shrink: 0;
}

.tpl-status {
  font-size: 0.625rem;
  font-weight: 700;
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  flex-shrink: 0;
}
.tpl-status--on {
  color: var(--color-success);
  background: color-mix(in srgb, var(--color-success) 10%, var(--color-surface));
}
.tpl-status--off {
  color: var(--color-text-faint);
  background: var(--color-surface-2);
}

/* Acoes sobrepostas — nao ocupam espaco */
.tpl-actions {
  position: absolute;
  right: 0.375rem;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  gap: 0.125rem;
  padding: 0.125rem 0.25rem;
  border-radius: 0.375rem;
  background: var(--color-surface-2);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s;
}
.tpl-row:hover .tpl-actions {
  opacity: 1;
  pointer-events: auto;
}

.tpl-actions button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 0.25rem;
  border: none;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background-color 0.1s, color 0.1s;
}
.tpl-actions button:hover {
  background: var(--color-surface);
  color: var(--color-text);
}
.tpl-action-danger:hover {
  color: var(--color-danger) !important;
}

/* Botoes de categoria no modal */
.cat-btn {
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  background: var(--color-surface-2);
  color: var(--color-text-muted);
  padding: 0.375rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  text-align: center;
  transition: border-color 0.15s, background-color 0.15s, color 0.15s;
  cursor: pointer;
}
.cat-btn--active {
  background: var(--color-accent-dim);
}

/* Tipo de credor no modal */
.fixeds_loan_type {
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  background: var(--color-surface-2);
  color: var(--color-text-muted);
  padding: 0.375rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  text-align: center;
  transition: border-color 0.15s, background-color 0.15s, color 0.15s;
  cursor: pointer;
}
.fixeds_loan_type--active {
  border-color: var(--color-loans);
  background: color-mix(in srgb, var(--color-loans) 12%, transparent);
  color: var(--color-loans);
}

/* Touch: acoes sempre visiveis */
@media (hover: none) {
  .tpl-actions {
    opacity: 1;
    pointer-events: auto;
  }
}

@media (max-width: 639px) {
  .tpl-actions {
    opacity: 1;
    pointer-events: auto;
  }
}
</style>
