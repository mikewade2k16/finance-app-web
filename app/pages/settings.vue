<script setup lang="ts">
import type { Category, SpendingLimit } from '~/stores/finance'
import { useFinanceStore } from '~/stores/finance'
import { useSeedData } from '~/composables/useSeedData'
import FixedsWorkspace from '~/components/settings/FixedsWorkspace.vue'
import StatementImportPanel from '~/components/StatementImportPanel.vue'

type LimitScope = 'category' | 'template'

const store = useFinanceStore()
const { seed, clearAll } = useSeedData()

onMounted(() => store.loadFromStorage())

const confirmSeed = ref(false)
const confirmClear = ref(false)

// ─── Cartoes ─────────────────────────────────────────────────────────────────

const showCardForm = ref(false)
const editingCardId = ref<string | null>(null)
const cardForm = reactive({
  name: '',
  person: '',
  dueDay: '' as string | number,
  closingDay: '' as string | number,
})

function resetCardForm() {
  cardForm.name = ''
  cardForm.person = ''
  cardForm.dueDay = ''
  cardForm.closingDay = ''
  editingCardId.value = null
}

function closeCardForm() {
  showCardForm.value = false
  resetCardForm()
}

function openAddCard() {
  resetCardForm()
  showCardForm.value = true
}

function openEditCard(id: string) {
  const card = store.cards.find(item => item.id === id)
  if (!card) return
  cardForm.name = card.name
  cardForm.person = card.person || ''
  cardForm.dueDay = card.dueDay ?? ''
  cardForm.closingDay = card.closingDay ?? ''
  editingCardId.value = id
  showCardForm.value = true
}

const cardFormValid = computed(() => !!cardForm.name.trim())

function submitCard() {
  if (!cardForm.name.trim()) return
  const payload = {
    name: cardForm.name.trim(),
    person: cardForm.person.trim() || undefined,
    dueDay: cardForm.dueDay !== '' ? Number(cardForm.dueDay) : undefined,
    closingDay: cardForm.closingDay !== '' ? Number(cardForm.closingDay) : undefined,
  }
  if (editingCardId.value) {
    store.updateCard(editingCardId.value, payload)
  } else {
    store.addCard(payload)
  }
  closeCardForm()
}

// ─── Limites ─────────────────────────────────────────────────────────────────

const showLimitForm = ref(false)
const editingLimitId = ref<string | null>(null)
const limitForm = reactive({
  name: '',
  amount: '' as string | number,
  alertAt: 80 as string | number,
  scope: 'category' as LimitScope,
  category: 'variable' as Category,
  templateId: '',
})

const categoryInfo: Record<Category, { label: string; icon: string }> = {
  cards: { label: 'Cartoes', icon: 'Cartao' },
  fixed: { label: 'Fixos', icon: 'Casa' },
  loans: { label: 'Emprestimos', icon: 'Divida' },
  variable: { label: 'Variaveis', icon: 'Fluxo' },
}

const now = new Date()
const defaultMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

function fmt(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function resetLimitForm() {
  limitForm.name = ''
  limitForm.amount = ''
  limitForm.alertAt = 80
  limitForm.scope = 'category'
  limitForm.category = 'variable'
  limitForm.templateId = ''
  editingLimitId.value = null
}

function closeLimitForm() {
  showLimitForm.value = false
  resetLimitForm()
}

function openAddLimit() {
  resetLimitForm()
  showLimitForm.value = true
}

function openEditLimit(limit: SpendingLimit) {
  limitForm.name = limit.name
  limitForm.amount = limit.amount
  limitForm.alertAt = limit.alertAt
  limitForm.scope = limit.templateId ? 'template' : 'category'
  limitForm.category = limit.category || 'variable'
  limitForm.templateId = limit.templateId || ''
  editingLimitId.value = limit.id
  showLimitForm.value = true
}

const limitFormValid = computed(() => {
  if (!limitForm.name.trim()) return false
  const amount = Number(limitForm.amount)
  const alertAt = Number(limitForm.alertAt)
  if (!amount || amount <= 0) return false
  if (!alertAt || alertAt < 1 || alertAt > 100) return false
  return limitForm.scope === 'category'
    ? !!limitForm.category
    : !!limitForm.templateId
})

function submitLimit() {
  if (!limitFormValid.value) return
  const payload = {
    name: limitForm.name.trim(),
    amount: Number(limitForm.amount),
    alertAt: Number(limitForm.alertAt),
    category: limitForm.scope === 'category' ? limitForm.category : undefined,
    templateId: limitForm.scope === 'template' ? limitForm.templateId : undefined,
  }
  if (editingLimitId.value) {
    store.updateSpendingLimit(editingLimitId.value, payload)
  } else {
    store.addSpendingLimit(payload)
  }
  closeLimitForm()
}

const limitTemplateOptions = computed(() =>
  store.templates
    .map(template => ({
      id: template.id,
      label: template.name,
      sublabel: categoryInfo[template.category].label,
    }))
    .sort((left, right) => left.label.localeCompare(right.label)),
)

const limitsWithMeta = computed(() =>
  store.spendingLimits.map(limit => ({
    ...limit,
    targetLabel: limit.templateId
      ? store.templates.find(template => template.id === limit.templateId)?.name || 'Template removido'
      : categoryInfo[limit.category || 'variable'].label,
    targetType: limit.templateId ? 'Template' : 'Categoria',
  })),
)

const totalLimitsAmount = computed(() =>
  store.spendingLimits.reduce((sum, limit) => sum + limit.amount, 0),
)

// ─── Seed / Clear ────────────────────────────────────────────────────────────

function runSeed() {
  clearAll()
  seed()
  store.loadFromStorage()
  confirmSeed.value = false
  navigateTo('/')
}

function runClear() {
  clearAll()
  confirmClear.value = false
  navigateTo('/')
}
</script>

<template>
  <div class="space-y-5 ">
    <!-- ─── Templates (componente autonomo) ────────────────────────────── -->
    <FixedsWorkspace />

    <div class="grid grid-cols-12 gap-4">
      <!-- ─── Cartoes ────────────────────────────────────────────────────── -->
      <section class="card col-span-6">
        <div class="section-header">
          <div>
            <h2 class="section-title">Cartoes</h2>
            <p class="text-sm s-muted">Base para faturas, fechamento e compras futuras.</p>
          </div>
          <button type="button" class="btn-primary text-sm" @click="openAddCard">Novo cartao</button>
        </div>

        <div v-if="store.cards.length > 0" class="space-y-2">
          <div v-for="card in store.cards" :key="card.id"
            class="flex items-start justify-between gap-3 px-3 py-2.5 rounded-lg surface-panel">
            <div class="min-w-0">
              <p class="text-sm font-semibold s-text">{{ card.name }}</p>
              <p class="text-xs s-faint">
                <template v-if="card.person">{{ card.person }}</template>
                <template v-if="card.closingDay"><span v-if="card.person"> · </span>Fecha dia {{ card.closingDay
                  }}</template>
                <template v-if="card.dueDay"><span v-if="card.person || card.closingDay"> · </span>Vence dia {{
                  card.dueDay }}</template>
                <template v-if="!card.person && !card.closingDay && !card.dueDay">Sem info adicional</template>
              </p>
            </div>
            <div class="flex gap-1.5 flex-shrink-0">
              <button type="button" class="btn-ghost text-xs px-2 py-1" @click="openEditCard(card.id)">Editar</button>
              <button type="button" class="btn-danger text-xs px-2 py-1"
                @click="store.removeCard(card.id)">Excluir</button>
            </div>
          </div>
        </div>

        <div v-else class="text-center py-6 rounded-lg" style="background-color: var(--color-surface-2);">
          <p class="text-sm s-muted">Nenhum cartao cadastrado.</p>
          <button type="button" class="btn-ghost text-xs mt-2" @click="openAddCard">Cadastrar primeiro cartao</button>
        </div>
      </section>

      <!-- ─── Spending limits ────────────────────────────────────────────── -->
      <section class="card col-span-6">
        <div class="section-header">
          <div>
            <h2 class="section-title">Limites de gasto</h2>
            <p class="text-sm s-muted">
              Alertas por categoria ou template.
              <span v-if="totalLimitsAmount > 0" class="s-text font-medium">Total: {{ fmt(totalLimitsAmount) }}</span>
            </p>
          </div>
          <button type="button" class="btn-primary text-sm" @click="openAddLimit">Novo limite</button>
        </div>

        <div v-if="limitsWithMeta.length > 0" class="space-y-2">
          <div v-for="limit in limitsWithMeta" :key="limit.id"
            class="flex items-start justify-between gap-3 px-3 py-2.5 rounded-lg surface-panel">
            <div class="min-w-0">
              <p class="text-sm font-semibold s-text">{{ limit.name }}</p>
              <p class="text-xs s-faint">
                {{ limit.targetType }} · {{ limit.targetLabel }} · Alerta em {{ limit.alertAt }}%
              </p>
            </div>
            <div class="flex items-center gap-3 flex-shrink-0">
              <strong class="text-sm font-bold s-text">{{ fmt(limit.amount) }}</strong>
              <div class="flex gap-1.5">
                <button type="button" class="btn-ghost text-xs px-2 py-1" @click="openEditLimit(limit)">Editar</button>
                <button type="button" class="btn-danger text-xs px-2 py-1"
                  @click="store.removeSpendingLimit(limit.id)">Excluir</button>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="text-center py-6 rounded-lg" style="background-color: var(--color-surface-2);">
          <p class="text-sm s-muted">Nenhum limite configurado.</p>
          <button type="button" class="btn-ghost text-xs mt-2" @click="openAddLimit">Criar primeiro limite</button>
        </div>
      </section>
    </div>

    <!-- ─── Importacao de extrato ──────────────────────────────────────── -->
    <StatementImportPanel :default-month-key="defaultMonthKey" />

    <!-- ─── Ferramentas ────────────────────────────────────────────────── -->
    <section class="card">
      <div class="section-header">
        <div>
          <h2 class="section-title">Ferramentas</h2>
          <p class="text-sm s-muted">Massa de teste e manutencao do ambiente local.</p>
        </div>
      </div>
      <div class="flex flex-wrap gap-3">
        <button type="button" class="btn-primary text-sm" @click="confirmSeed = true">Popular dados de teste</button>
        <button type="button" class="btn-danger text-sm" @click="confirmClear = true">Limpar tudo</button>
        <NuxtLink to="/themes" class="btn-ghost text-sm">Abrir temas</NuxtLink>
        <NuxtLink to="/income" class="btn-ghost text-sm">Abrir entradas</NuxtLink>
      </div>
    </section>

    <!-- ─── Modais ─────────────────────────────────────────────────────── -->

    <BaseModal :open="showCardForm" :title="editingCardId ? 'Editar cartao' : 'Novo cartao'" max-width="24rem"
      @close="closeCardForm">
      <div class="space-y-3">
        <label class="block space-y-1">
          <span class="label">Nome</span>
          <input v-model="cardForm.name" class="input" placeholder="Nubank, Inter, Digio..." autofocus>
        </label>
        <label class="block space-y-1">
          <span class="label">Pessoa</span>
          <input v-model="cardForm.person" class="input" placeholder="mk, ange, casa...">
        </label>
        <div class="grid grid-cols-2 gap-3">
          <label class="block space-y-1">
            <span class="label">Dia de fechamento</span>
            <input v-model="cardForm.closingDay" class="input" type="number" min="1" max="31" placeholder="15">
          </label>
          <label class="block space-y-1">
            <span class="label">Dia de vencimento</span>
            <input v-model="cardForm.dueDay" class="input" type="number" min="1" max="31" placeholder="22">
          </label>
        </div>
        <div class="flex gap-3 pt-1">
          <button type="button" class="btn-ghost flex-1 justify-center" @click="closeCardForm">Cancelar</button>
          <button type="button" class="btn-primary flex-1 justify-center" :disabled="!cardFormValid"
            @click="submitCard">Salvar</button>
        </div>
      </div>
    </BaseModal>

    <BaseModal :open="showLimitForm" :title="editingLimitId ? 'Editar limite' : 'Novo limite'" max-width="28rem"
      @close="closeLimitForm">
      <div class="space-y-3">
        <label class="block space-y-1">
          <span class="label">Nome</span>
          <input v-model="limitForm.name" class="input" placeholder="Mercado, delivery, teto cartoes...">
        </label>
        <div class="grid grid-cols-2 gap-3">
          <label class="block space-y-1">
            <span class="label">Valor (R$)</span>
            <input v-model="limitForm.amount" class="input" type="number" min="0" step="0.01" placeholder="0,00">
          </label>
          <label class="block space-y-1">
            <span class="label">Alertar em (%)</span>
            <input v-model="limitForm.alertAt" class="input" type="number" min="1" max="100" step="1" placeholder="80">
          </label>
        </div>
        <label class="block space-y-1">
          <span class="label">Escopo</span>
          <select v-model="limitForm.scope" class="input">
            <option value="category">Categoria</option>
            <option value="template">Template</option>
          </select>
        </label>
        <label v-if="limitForm.scope === 'category'" class="block space-y-1">
          <span class="label">Categoria</span>
          <select v-model="limitForm.category" class="input">
            <option v-for="(meta, category) in categoryInfo" :key="category" :value="category">
              {{ meta.label }}
            </option>
          </select>
        </label>
        <label v-else class="block space-y-1">
          <span class="label">Template</span>
          <select v-model="limitForm.templateId" class="input">
            <option value="">Selecionar</option>
            <option v-for="template in limitTemplateOptions" :key="template.id" :value="template.id">
              {{ template.label }} · {{ template.sublabel }}
            </option>
          </select>
        </label>
        <div class="flex gap-3 pt-1">
          <button type="button" class="btn-ghost flex-1 justify-center" @click="closeLimitForm">Cancelar</button>
          <button type="button" class="btn-primary flex-1 justify-center" :disabled="!limitFormValid"
            @click="submitLimit">Salvar</button>
        </div>
      </div>
    </BaseModal>

    <BaseModal :open="confirmSeed" title="Popular dados de teste" max-width="24rem" @close="confirmSeed = false">
      <div class="space-y-4">
        <p class="text-sm s-muted">
          Isso vai limpar os dados atuais e repopular com massa de teste.
        </p>
        <div class="flex gap-3">
          <button type="button" class="btn-ghost flex-1 justify-center" @click="confirmSeed = false">Cancelar</button>
          <button type="button" class="btn-primary flex-1 justify-center" @click="runSeed">Popular</button>
        </div>
      </div>
    </BaseModal>

    <BaseModal :open="confirmClear" title="Limpar todos os dados" max-width="24rem" @close="confirmClear = false">
      <div class="space-y-4">
        <p class="text-sm s-muted">
          Todos os dados locais serao removidos permanentemente.
        </p>
        <div class="flex gap-3">
          <button type="button" class="btn-ghost flex-1 justify-center" @click="confirmClear = false">Cancelar</button>
          <button type="button" class="btn-danger flex-1 justify-center" @click="runClear">Limpar</button>
        </div>
      </div>
    </BaseModal>
  </div>
</template>

<style scoped>
.section-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
}

.section-title {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-text);
  line-height: 1.2;
}

@media (max-width: 639px) {
  .section-header {
    flex-direction: column;
    gap: 0.5rem;
  }
}
</style>
