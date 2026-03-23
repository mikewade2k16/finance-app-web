<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'

const store = useFinanceStore()
onMounted(() => store.loadFromStorage())

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const MONTH_NAMES_SHORT = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']

// ─── Cálculos ───────────────────────────────────────────────────────────────

const totalTarget = computed(() => store.savingsGoals.reduce((s, g) => s + g.targetAmount, 0))
const totalSaved = computed(() => store.savingsGoals.reduce((s, g) => s + g.currentAmount, 0))
const overallPercent = computed(() => totalTarget.value > 0 ? Math.round((totalSaved.value / totalTarget.value) * 100) : 0)

const monthlySavings = computed(() => {
  const keys = Object.keys(store.months).sort()
  if (keys.length < 2) return 0
  const balances = keys.map(k => store.monthTotalIncome(k) - store.monthSummary(k).total)
  const positive = balances.filter(b => b > 0)
  return positive.length > 0 ? Math.round(positive.reduce((s, b) => s + b, 0) / positive.length) : 0
})

function goalPercent(goal: typeof store.savingsGoals[0]) {
  return goal.targetAmount > 0 ? Math.round((goal.currentAmount / goal.targetAmount) * 100) : 0
}

function monthsRemaining(goal: typeof store.savingsGoals[0]) {
  const remaining = goal.targetAmount - goal.currentAmount
  if (remaining <= 0) return 0
  if (monthlySavings.value <= 0) return null
  return Math.ceil(remaining / monthlySavings.value)
}

function projectedDate(goal: typeof store.savingsGoals[0]) {
  const months = monthsRemaining(goal)
  if (months === null || months === 0) return null
  const now = new Date()
  const target = new Date(now.getFullYear(), now.getMonth() + months, 1)
  return `${MONTH_NAMES_SHORT[target.getMonth()]} ${target.getFullYear()}`
}

function formatTargetDate(d: string) {
  const parts = d.split('-').map(Number)
  const y = parts[0] ?? 0, m = parts[1] ?? 1
  return `${MONTH_NAMES_SHORT[m - 1]} ${y}`
}

function isOnTrack(goal: typeof store.savingsGoals[0]) {
  if (!goal.targetDate) return null
  const pd = projectedDate(goal)
  if (!pd) return null
  const parts = goal.targetDate.split('-').map(Number)
  const ty = parts[0] ?? 0, tm = parts[1] ?? 1
  const months = monthsRemaining(goal)
  if (months === null) return null
  const now = new Date()
  const projected = new Date(now.getFullYear(), now.getMonth() + months, 1)
  const target = new Date(ty, tm - 1, 1)
  return projected <= target
}

// ─── Inline add ─────────────────────────────────────────────────────────────

const adding = ref(false)
const inlineForm = reactive({ name: '', target: '', current: '', targetDate: '', notes: '' })
const inlineNameRef = ref<HTMLInputElement | null>(null)

function startAdd() {
  inlineForm.name = ''
  inlineForm.target = ''
  inlineForm.current = '0'
  inlineForm.targetDate = ''
  inlineForm.notes = ''
  adding.value = true
  nextTick(() => inlineNameRef.value?.focus())
}

function saveInline() {
  const target = parseFloat(inlineForm.target)
  const current = parseFloat(inlineForm.current) || 0
  if (!inlineForm.name.trim() || !target || target <= 0) return
  store.addSavingsGoal({
    name: inlineForm.name.trim(),
    targetAmount: target,
    currentAmount: current,
    targetDate: inlineForm.targetDate.trim() || undefined,
    notes: inlineForm.notes.trim() || undefined,
  })
  inlineForm.name = ''
  inlineForm.target = ''
  inlineForm.current = '0'
  inlineForm.targetDate = ''
  inlineForm.notes = ''
  nextTick(() => inlineNameRef.value?.focus())
}

function cancelInline() { adding.value = false }

// ─── Edit modal ─────────────────────────────────────────────────────────────

const editing = ref(false)
const editId = ref('')
const editForm = reactive({ name: '', target: '', current: '', targetDate: '', notes: '' })

function openEdit(id: string) {
  const goal = store.savingsGoals.find(g => g.id === id)
  if (!goal) return
  editId.value = id
  editForm.name = goal.name
  editForm.target = String(goal.targetAmount)
  editForm.current = String(goal.currentAmount)
  editForm.targetDate = goal.targetDate || ''
  editForm.notes = goal.notes || ''
  editing.value = true
}

function saveEdit() {
  const target = parseFloat(editForm.target)
  const current = parseFloat(editForm.current) || 0
  if (!editForm.name.trim() || !target || target <= 0) return
  store.updateSavingsGoal(editId.value, {
    name: editForm.name.trim(),
    targetAmount: target,
    currentAmount: current,
    targetDate: editForm.targetDate.trim() || undefined,
    notes: editForm.notes.trim() || undefined,
  })
  editing.value = false
}

// ─── Depositar / retirar rápido ─────────────────────────────────────────────

const depositGoalId = ref('')
const depositAmount = ref('')
const depositRef = ref<HTMLInputElement | null>(null)

function startDeposit(id: string) {
  depositGoalId.value = id
  depositAmount.value = ''
  nextTick(() => depositRef.value?.focus())
}

function submitDeposit() {
  const amount = parseFloat(depositAmount.value)
  if (!amount) return
  const goal = store.savingsGoals.find(g => g.id === depositGoalId.value)
  if (!goal) return
  const newAmount = Math.max(0, goal.currentAmount + amount)
  store.updateSavingsGoal(depositGoalId.value, { currentAmount: newAmount })
  depositGoalId.value = ''
}

function cancelDeposit() { depositGoalId.value = '' }
</script>

<template>
  <div class="space-y-6">
    <!-- ─── Header ───────────────────────────────────────────────────────── -->
    <div class="flex items-start justify-between gap-4">
      <div>
        <h1 class="text-xl font-bold s-text">Metas de Poupança</h1>
        <p class="text-sm s-muted mt-0.5">Acompanhe seu progresso para cada objetivo</p>
      </div>
      <button v-if="!adding" @click="startAdd" class="btn btn-primary text-sm">+ Nova meta</button>
    </div>

    <!-- ─── Overview ─────────────────────────────────────────────────────── -->
    <div class="card p-5">
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
        <div>
          <p class="text-xs s-muted mb-1">Meta total</p>
          <p class="font-mono font-bold text-lg s-text">{{ fmt(totalTarget) }}</p>
        </div>
        <div>
          <p class="text-xs s-muted mb-1">Guardado</p>
          <p class="font-mono font-bold text-lg" style="color: var(--color-success);">{{ fmt(totalSaved) }}</p>
        </div>
        <div>
          <p class="text-xs s-muted mb-1">Falta</p>
          <p class="font-mono font-bold text-lg" style="color: var(--color-accent);">{{ fmt(totalTarget - totalSaved) }}</p>
        </div>
        <div>
          <p class="text-xs s-muted mb-1">Economia média/mês</p>
          <p class="font-mono font-bold text-lg" :style="monthlySavings > 0 ? 'color: var(--color-success)' : ''">
            {{ monthlySavings > 0 ? fmt(monthlySavings) : '—' }}
          </p>
        </div>
      </div>

      <!-- Barra geral -->
      <div class="flex justify-between text-xs s-muted mb-1.5">
        <span>Progresso geral</span>
        <span>{{ overallPercent }}%</span>
      </div>
      <div class="h-3 rounded-full overflow-hidden" style="background-color: var(--color-surface-3);">
        <div
          class="h-full rounded-full transition-all duration-700"
          :style="{ width: `${overallPercent}%`, backgroundColor: overallPercent >= 100 ? 'var(--color-success)' : 'var(--color-accent)' }"
        />
      </div>
    </div>

    <!-- ─── Inline add ───────────────────────────────────────────────────── -->
    <div
      v-if="adding"
      class="card p-3 flex flex-wrap gap-2 items-center"
      style="border-color: var(--color-accent-dim);"
    >
      <input
        ref="inlineNameRef"
        v-model="inlineForm.name"
        class="input flex-1 text-sm" style="min-width: 120px;"
        placeholder="Nome da meta…"
        @keydown.enter.prevent="saveInline"
        @keydown.esc.prevent="cancelInline"
      />
      <input
        v-model="inlineForm.target"
        class="input text-sm" style="width: 8rem;"
        type="number" step="0.01" placeholder="Meta R$"
        @keydown.enter.prevent="saveInline"
        @keydown.esc.prevent="cancelInline"
      />
      <input
        v-model="inlineForm.current"
        class="input text-sm" style="width: 8rem;"
        type="number" step="0.01" placeholder="Já guardado"
        @keydown.enter.prevent="saveInline"
        @keydown.esc.prevent="cancelInline"
      />
      <input
        v-model="inlineForm.targetDate"
        class="input text-sm" style="width: 6.5rem;"
        placeholder="AAAA-MM"
        @keydown.enter.prevent="saveInline"
        @keydown.esc.prevent="cancelInline"
      />
      <input
        v-model="inlineForm.notes"
        class="input flex-1 text-sm" style="min-width: 80px;"
        placeholder="Obs"
        @keydown.enter.prevent="saveInline"
        @keydown.esc.prevent="cancelInline"
      />
      <button @click="saveInline" class="btn btn-primary text-xs" style="padding: 0.375rem 0.75rem;">✓</button>
      <button @click="cancelInline" class="btn btn-ghost text-xs" style="padding: 0.375rem 0.75rem;">✕</button>
    </div>

    <!-- ─── Goals list ───────────────────────────────────────────────────── -->
    <div v-if="store.savingsGoals.length === 0 && !adding" class="card p-8 text-center">
      <p class="s-muted">Nenhuma meta cadastrada.</p>
      <button @click="startAdd" class="btn btn-primary text-sm mt-4">+ Criar primeira meta</button>
    </div>

    <div v-else class="space-y-3">
      <div
        v-for="goal in store.savingsGoals" :key="goal.id"
        class="card p-4"
        :style="goalPercent(goal) >= 100 ? 'border-color: color-mix(in srgb, var(--color-success) 30%, var(--color-border)); background-color: color-mix(in srgb, var(--color-success) 5%, var(--color-surface));' : ''"
      >
        <div class="flex items-start justify-between gap-3 mb-3">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-sm font-semibold s-text">{{ goal.name }}</span>
              <span
                v-if="goalPercent(goal) >= 100"
                class="text-xs px-1.5 py-0.5 rounded-md font-medium"
                style="background-color: color-mix(in srgb, var(--color-success) 15%, var(--color-surface)); color: var(--color-success);"
              >Concluída!</span>
              <span
                v-else-if="isOnTrack(goal) !== null"
                class="text-xs px-1.5 py-0.5 rounded-md font-medium"
                :style="isOnTrack(goal)
                  ? 'background-color: color-mix(in srgb, var(--color-success) 15%, var(--color-surface)); color: var(--color-success);'
                  : 'background-color: color-mix(in srgb, var(--color-warning) 15%, var(--color-surface)); color: var(--color-warning);'"
              >{{ isOnTrack(goal) ? 'No prazo' : 'Atrasada' }}</span>
            </div>
            <div class="flex items-center gap-3 mt-0.5 text-xs s-faint flex-wrap">
              <span v-if="goal.notes">{{ goal.notes }}</span>
              <span v-if="goal.targetDate">Prazo: {{ formatTargetDate(goal.targetDate) }}</span>
              <span v-if="projectedDate(goal) && goalPercent(goal) < 100">
                Projeção: {{ projectedDate(goal) }} ({{ monthsRemaining(goal) }} meses)
              </span>
            </div>
          </div>

          <div class="flex items-center gap-1 flex-shrink-0">
            <button
              @click="startDeposit(goal.id)"
              class="p-1.5 rounded transition-colors s-faint hover:s-success"
              title="Depositar / Retirar"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button @click="openEdit(goal.id)" class="p-1.5 rounded transition-colors s-faint hover:s-text" title="Editar">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button @click="store.removeSavingsGoal(goal.id)" class="p-1.5 rounded transition-colors s-faint hover:s-danger" title="Excluir">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Progress bar -->
        <div class="flex justify-between text-xs mb-1.5">
          <span style="color: var(--color-success);">{{ fmt(goal.currentAmount) }}</span>
          <span class="s-muted">{{ goalPercent(goal) }}% de {{ fmt(goal.targetAmount) }}</span>
        </div>
        <div class="h-2.5 rounded-full overflow-hidden" style="background-color: var(--color-surface-3);">
          <div
            class="h-full rounded-full transition-all duration-500"
            :style="{
              width: `${Math.min(goalPercent(goal), 100)}%`,
              backgroundColor: goalPercent(goal) >= 100 ? 'var(--color-success)' : goalPercent(goal) >= 50 ? 'var(--color-accent)' : 'var(--color-warning)',
            }"
          />
        </div>
        <div class="flex justify-between text-xs mt-1.5">
          <span class="s-faint">Falta {{ fmt(Math.max(0, goal.targetAmount - goal.currentAmount)) }}</span>
          <span v-if="monthlySavings > 0 && goalPercent(goal) < 100" class="s-faint">
            ~{{ fmt(monthlySavings) }}/mês
          </span>
        </div>

        <!-- Inline deposit -->
        <div v-if="depositGoalId === goal.id" class="flex items-center gap-2 mt-3 pt-3" style="border-top: 1px solid var(--color-border);">
          <span class="text-xs s-muted">Valor:</span>
          <input
            ref="depositRef"
            v-model="depositAmount"
            class="input text-sm" style="width: 8rem;"
            type="number" step="0.01" placeholder="+500 ou -200"
            @keydown.enter.prevent="submitDeposit"
            @keydown.esc.prevent="cancelDeposit"
          />
          <button @click="submitDeposit" class="btn btn-primary text-xs" style="padding: 0.375rem 0.75rem;">Depositar</button>
          <button @click="cancelDeposit" class="btn btn-ghost text-xs" style="padding: 0.375rem 0.75rem;">✕</button>
        </div>
      </div>
    </div>

    <!-- ─── Botão add (bottom) ───────────────────────────────────────────── -->
    <button
      v-if="!adding && store.savingsGoals.length > 0"
      @click="startAdd"
      class="flex items-center gap-2 p-3 rounded-xl border border-dashed text-sm transition-colors w-full"
      style="border-color: var(--color-border); color: var(--color-text-faint);"
      @mouseenter="($el as HTMLElement).style.borderColor = 'var(--color-accent)'; ($el as HTMLElement).style.color = 'var(--color-accent)'"
      @mouseleave="($el as HTMLElement).style.borderColor = 'var(--color-border)'; ($el as HTMLElement).style.color = 'var(--color-text-faint)'"
    >
      <svg style="width: 1rem; height: 1rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
      </svg>
      Adicionar meta
    </button>

    <!-- ─── Edit modal ───────────────────────────────────────────────────── -->
    <BaseModal :open="editing" title="Editar meta" max-width="28rem" @close="editing = false" @confirm="saveEdit">
      <div class="flex flex-col gap-4">
        <div>
          <label class="label">Nome</label>
          <input v-model="editForm.name" class="input" placeholder="Nome da meta" @keydown.enter.prevent="saveEdit" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Meta (R$)</label>
            <input v-model="editForm.target" class="input" type="number" step="0.01" @keydown.enter.prevent="saveEdit" />
          </div>
          <div>
            <label class="label">Guardado (R$)</label>
            <input v-model="editForm.current" class="input" type="number" step="0.01" @keydown.enter.prevent="saveEdit" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Prazo (AAAA-MM)</label>
            <input v-model="editForm.targetDate" class="input" placeholder="2027-01" @keydown.enter.prevent="saveEdit" />
          </div>
          <div>
            <label class="label">Observações</label>
            <input v-model="editForm.notes" class="input" placeholder="Opcional" @keydown.enter.prevent="saveEdit" />
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-1">
          <button @click="editing = false" class="btn btn-ghost text-sm">Cancelar</button>
          <button @click="saveEdit" class="btn btn-primary text-sm">Salvar</button>
        </div>
      </div>
    </BaseModal>
  </div>
</template>
