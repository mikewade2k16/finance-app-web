<script setup lang="ts">
import { useFinanceStore } from '~/stores/finance'

const props = defineProps<{
  open: boolean
  sourceKey: string // YYYY-MM
}>()

const emit = defineEmits<{
  close: []
  done: [targets: string[]] // keys duplicados
}>()

const store = useFinanceStore()

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

// ─── Modo ────────────────────────────────────────────────────────────────────

type Mode = 'single' | 'batch'
const mode = ref<Mode>('single')

// ─── Modo single ─────────────────────────────────────────────────────────────

const sourceYear = computed(() => Number(props.sourceKey.split('-')[0]))
const sourceMonth = computed(() => Number(props.sourceKey.split('-')[1]))

const singleTarget = reactive({
  year: sourceYear.value,
  month: sourceMonth.value < 12 ? sourceMonth.value + 1 : 1,
})

// Atualiza quando source muda
watch(() => props.sourceKey, () => {
  singleTarget.year = sourceMonth.value < 12 ? sourceYear.value : sourceYear.value + 1
  singleTarget.month = sourceMonth.value < 12 ? sourceMonth.value + 1 : 1
})

const singleTargetKey = computed(() =>
  `${singleTarget.year}-${String(singleTarget.month).padStart(2, '0')}`,
)

// ─── Modo batch ──────────────────────────────────────────────────────────────

const batchEndMonth = ref(12)
const batchEndYear = ref(sourceYear.value)

// Gera lista de meses do proximo mes ate o fim selecionado
const batchMonths = computed(() => {
  const result: { year: number; month: number; key: string; label: string }[] = []
  let y = sourceYear.value
  let m = sourceMonth.value + 1
  if (m > 12) { m = 1; y++ }

  const endTotal = batchEndYear.value * 12 + batchEndMonth.value
  while (y * 12 + m <= endTotal) {
    const key = `${y}-${String(m).padStart(2, '0')}`
    result.push({ year: y, month: m, key, label: `${MONTH_NAMES[m - 1]} ${y}` })
    m++
    if (m > 12) { m = 1; y++ }
  }
  return result
})

// Meses selecionados (por key)
const selectedKeys = ref<Set<string>>(new Set())

// Inicializa selecao quando batch muda
watch(batchMonths, (months) => {
  selectedKeys.value = new Set(months.map(m => m.key))
}, { immediate: true })

function toggleMonth(key: string) {
  const s = new Set(selectedKeys.value)
  if (s.has(key)) s.delete(key)
  else s.add(key)
  selectedKeys.value = s
}

function selectAll() {
  selectedKeys.value = new Set(batchMonths.value.map(m => m.key))
}

function selectEmpty() {
  selectedKeys.value = new Set(
    batchMonths.value
      .filter(m => !store.months[m.key])
      .map(m => m.key),
  )
}

function deselectAll() {
  selectedKeys.value = new Set()
}

// ─── Info dos meses destino ──────────────────────────────────────────────────

interface TargetInfo {
  key: string
  label: string
  year: number
  month: number
  exists: boolean
  hasExtraData: boolean
  extraExpenses: number
  incomeEntries: number
  hasPaid: boolean
}

function getTargetInfo(key: string, label: string, year: number, month: number): TargetInfo {
  const exists = !!store.months[key]
  if (!exists) return { key, label, year, month, exists, hasExtraData: false, extraExpenses: 0, incomeEntries: 0, hasPaid: false }
  const extra = store.monthExtraData(key)
  return {
    key, label, year, month, exists,
    hasExtraData: extra.extraExpenses.length > 0 || extra.incomeEntries > 0 || extra.hasPaid,
    extraExpenses: extra.extraExpenses.length,
    incomeEntries: extra.incomeEntries,
    hasPaid: extra.hasPaid,
  }
}

// ─── Step de confirmacao ─────────────────────────────────────────────────────

const step = ref<'select' | 'confirm'>('select')
const confirmed = ref(false)

// Meses que serao afetados (com info)
const targetsToProcess = computed<TargetInfo[]>(() => {
  if (mode.value === 'single') {
    return [getTargetInfo(
      singleTargetKey.value,
      `${MONTH_NAMES[singleTarget.month - 1]} ${singleTarget.year}`,
      singleTarget.year,
      singleTarget.month,
    )]
  }
  return batchMonths.value
    .filter(m => selectedKeys.value.has(m.key))
    .map(m => getTargetInfo(m.key, m.label, m.year, m.month))
})

const targetsWithData = computed(() => targetsToProcess.value.filter(t => t.hasExtraData))
const targetsEmpty = computed(() => targetsToProcess.value.filter(t => !t.exists))
const targetsTemplateOnly = computed(() => targetsToProcess.value.filter(t => t.exists && !t.hasExtraData))
const needsConfirmation = computed(() => targetsWithData.value.length > 0)

function goToConfirm() {
  if (targetsToProcess.value.length === 0) return
  if (needsConfirmation.value) {
    step.value = 'confirm'
    confirmed.value = false
  } else {
    execute()
  }
}

function execute() {
  const targets = targetsToProcess.value.map(t => ({ year: t.year, month: t.month }))
  if (targets.length === 1) {
    store.duplicateMonth(props.sourceKey, targets[0]!.year, targets[0]!.month, true)
  } else {
    store.duplicateMonthBatch(props.sourceKey, targets)
  }
  emit('done', targetsToProcess.value.map(t => t.key))
}

function close() {
  step.value = 'select'
  confirmed.value = false
  mode.value = 'single'
  emit('close')
}

function back() {
  step.value = 'select'
  confirmed.value = false
}

function fmt(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// Reset ao abrir
watch(() => props.open, (v) => {
  if (v) {
    step.value = 'select'
    confirmed.value = false
    mode.value = 'single'
    singleTarget.year = sourceMonth.value < 12 ? sourceYear.value : sourceYear.value + 1
    singleTarget.month = sourceMonth.value < 12 ? sourceMonth.value + 1 : 1
    batchEndYear.value = sourceYear.value
    batchEndMonth.value = 12
  }
})
</script>

<template>
  <BaseModal
    :open="open"
    title="Duplicar mes"
    max-width="32rem"
    @close="close"
  >
    <!-- ─── Step 1: Selecao ──────────────────────────────────────────── -->
    <div v-if="step === 'select'" class="space-y-4">
      <p class="text-sm s-muted">
        Copiar lancamentos de <strong class="s-text">{{ MONTH_NAMES[sourceMonth - 1] }} {{ sourceYear }}</strong>.
        Todos serao marcados como nao pagos.
      </p>

      <!-- Modo -->
      <div class="flex gap-2">
        <button
          @click="mode = 'single'"
          class="flex-1 px-3 py-2 rounded-lg text-sm font-medium border transition-all text-center"
          :style="mode === 'single'
            ? 'border-color: var(--color-accent); background-color: var(--color-accent-dim); color: var(--color-accent);'
            : 'border-color: var(--color-border); background-color: var(--color-surface); color: var(--color-text-2);'"
        >Um mes</button>
        <button
          @click="mode = 'batch'"
          class="flex-1 px-3 py-2 rounded-lg text-sm font-medium border transition-all text-center"
          :style="mode === 'batch'
            ? 'border-color: var(--color-accent); background-color: var(--color-accent-dim); color: var(--color-accent);'
            : 'border-color: var(--color-border); background-color: var(--color-surface); color: var(--color-text-2);'"
        >Em lote (varios meses)</button>
      </div>

      <!-- Modo single -->
      <div v-if="mode === 'single'" class="grid grid-cols-2 gap-3">
        <div>
          <label class="label">Ano</label>
          <input v-model.number="singleTarget.year" type="number" min="2024" max="2030" class="input" />
        </div>
        <div>
          <label class="label">Mes</label>
          <select v-model.number="singleTarget.month" class="input">
            <option v-for="m in 12" :key="m" :value="m">{{ MONTH_NAMES[m - 1] }}</option>
          </select>
        </div>
      </div>

      <!-- Modo batch -->
      <div v-if="mode === 'batch'" class="space-y-3">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Ate o ano</label>
            <input v-model.number="batchEndYear" type="number" :min="sourceYear" max="2030" class="input" />
          </div>
          <div>
            <label class="label">Ate o mes</label>
            <select v-model.number="batchEndMonth" class="input">
              <option v-for="m in 12" :key="m" :value="m">{{ MONTH_NAMES[m - 1] }}</option>
            </select>
          </div>
        </div>

        <!-- Acoes rapidas -->
        <div class="flex flex-wrap gap-1.5">
          <button @click="selectAll" class="text-xs px-2 py-1 rounded-md font-medium" style="background-color: var(--color-surface-2); color: var(--color-text-2);">
            Selecionar todos
          </button>
          <button @click="selectEmpty" class="text-xs px-2 py-1 rounded-md font-medium" style="background-color: var(--color-surface-2); color: var(--color-text-2);">
            Apenas vazios
          </button>
          <button @click="deselectAll" class="text-xs px-2 py-1 rounded-md font-medium" style="background-color: var(--color-surface-2); color: var(--color-text-2);">
            Limpar selecao
          </button>
        </div>

        <!-- Lista de meses -->
        <div
          v-if="batchMonths.length > 0"
          class="space-y-1 max-h-56 overflow-y-auto rounded-lg border p-2"
          style="border-color: var(--color-border); background-color: var(--color-surface);"
        >
          <label
            v-for="m in batchMonths" :key="m.key"
            class="flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer transition-colors text-sm"
            :style="selectedKeys.has(m.key) ? 'background-color: var(--color-accent-dim);' : ''"
            @click.prevent="toggleMonth(m.key)"
          >
            <input
              type="checkbox"
              :checked="selectedKeys.has(m.key)"
              class="rounded flex-shrink-0"
              @click.stop
              @change="toggleMonth(m.key)"
            />
            <span class="flex-1 font-medium" :class="selectedKeys.has(m.key) ? 's-text' : 's-muted'">{{ m.label }}</span>

            <!-- Status do mes -->
            <span v-if="!store.months[m.key]" class="text-xs px-1.5 py-0.5 rounded" style="background-color: var(--color-surface-2); color: var(--color-text-faint);">
              Vazio
            </span>
            <span
              v-else-if="store.monthExtraData(m.key).extraExpenses.length > 0 || store.monthExtraData(m.key).incomeEntries > 0 || store.monthExtraData(m.key).hasPaid"
              class="text-xs px-1.5 py-0.5 rounded font-medium"
              style="background-color: color-mix(in srgb, var(--color-warning) 15%, var(--color-surface)); color: var(--color-warning);"
            >
              Tem dados
            </span>
            <span v-else class="text-xs px-1.5 py-0.5 rounded" style="background-color: var(--color-surface-2); color: var(--color-text-faint);">
              So templates
            </span>
          </label>
        </div>
        <p v-else class="text-xs s-faint text-center py-3">Nenhum mes no periodo selecionado.</p>

        <!-- Resumo da selecao -->
        <div v-if="batchMonths.length > 0" class="text-xs s-muted">
          {{ selectedKeys.size }} mes(es) selecionado(s)
        </div>
      </div>

      <!-- Botoes -->
      <div class="flex gap-3 pt-1">
        <button @click="close" class="btn btn-ghost flex-1 justify-center">Cancelar</button>
        <button
          @click="goToConfirm"
          :disabled="targetsToProcess.length === 0"
          class="btn-primary flex-1 justify-center"
          :style="targetsToProcess.length === 0 ? 'opacity: 0.5; cursor: not-allowed;' : ''"
        >
          {{ needsConfirmation ? 'Revisar' : 'Duplicar' }}
        </button>
      </div>
    </div>

    <!-- ─── Step 2: Confirmacao ───────────────────────────────────────── -->
    <div v-if="step === 'confirm'" class="space-y-4">
      <p class="text-sm s-muted">
        Revise os meses que serao afetados antes de confirmar.
      </p>

      <!-- Meses vazios -->
      <div v-if="targetsEmpty.length > 0" class="space-y-1">
        <p class="text-xs font-semibold s-muted uppercase tracking-wide">Meses novos (sem dados)</p>
        <div class="flex flex-wrap gap-1.5">
          <span
            v-for="t in targetsEmpty" :key="t.key"
            class="text-xs px-2 py-1 rounded-lg font-medium"
            style="background-color: color-mix(in srgb, var(--color-success) 10%, var(--color-surface)); color: var(--color-success);"
          >{{ t.label }}</span>
        </div>
      </div>

      <!-- Meses so com templates -->
      <div v-if="targetsTemplateOnly.length > 0" class="space-y-1">
        <p class="text-xs font-semibold s-muted uppercase tracking-wide">Meses com apenas templates fixos</p>
        <div class="flex flex-wrap gap-1.5">
          <span
            v-for="t in targetsTemplateOnly" :key="t.key"
            class="text-xs px-2 py-1 rounded-lg font-medium"
            style="background-color: color-mix(in srgb, var(--color-accent) 10%, var(--color-surface)); color: var(--color-accent);"
          >{{ t.label }}</span>
        </div>
      </div>

      <!-- Meses com dados (perigo!) -->
      <div v-if="targetsWithData.length > 0" class="space-y-2">
        <p class="text-xs font-semibold uppercase tracking-wide" style="color: var(--color-warning);">
          Meses com dados que serao perdidos
        </p>
        <div
          class="space-y-2 max-h-48 overflow-y-auto rounded-lg border p-2"
          style="border-color: color-mix(in srgb, var(--color-warning) 30%, var(--color-border)); background-color: color-mix(in srgb, var(--color-warning) 5%, var(--color-surface));"
        >
          <div
            v-for="t in targetsWithData" :key="t.key"
            class="px-2.5 py-2 rounded-lg text-sm"
            style="background-color: var(--color-surface);"
          >
            <div class="font-semibold s-text mb-1">{{ t.label }}</div>
            <div class="text-xs s-muted space-y-0.5">
              <p v-if="t.extraExpenses > 0">
                <strong class="s-text">{{ t.extraExpenses }}</strong> lancamento(s) manual/variavel
              </p>
              <p v-if="t.incomeEntries > 0">
                <strong class="s-text">{{ t.incomeEntries }}</strong> entrada(s) variavel
              </p>
              <p v-if="t.hasPaid">
                Tem lancamentos marcados como <strong style="color: var(--color-success);">pagos</strong>
              </p>
            </div>
          </div>
        </div>

        <label class="flex items-center gap-2 text-xs s-muted cursor-pointer">
          <input type="checkbox" v-model="confirmed" class="rounded" />
          Entendi que esses dados serao substituidos
        </label>
      </div>

      <!-- Botoes -->
      <div class="flex gap-3 pt-1">
        <button @click="back" class="btn btn-ghost flex-1 justify-center">Voltar</button>
        <button
          @click="execute"
          :disabled="needsConfirmation && !confirmed"
          class="flex-1 justify-center"
          :class="needsConfirmation ? 'btn-danger' : 'btn-primary'"
          :style="needsConfirmation && !confirmed ? 'opacity: 0.5; cursor: not-allowed;' : ''"
        >
          Duplicar {{ targetsToProcess.length }} mes(es)
        </button>
      </div>
    </div>
  </BaseModal>
</template>
