<script setup lang="ts">
import type { StatementImportSuggestion, StatementSource } from '~/composables/useStatementImport'
import {
  buildStatementSuggestions,
  importStatementSuggestions,
  parseCsvStatement,
  parseOfxStatement,
} from '~/composables/useStatementImport'
import { useFinanceStore } from '~/stores/finance'

const props = defineProps<{
  defaultMonthKey: string
}>()

const store = useFinanceStore()

const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

const statementImportFileName = ref('')
const statementImportDetectedSource = ref<StatementSource | null>(null)
const statementImportFallbackMonthKey = ref(props.defaultMonthKey)
const statementImportForceMonth = ref(false)
const statementImportRows = ref<StatementImportSuggestion[]>([])
const statementImportError = ref('')
const statementImportSummary = ref<{
  importedIncome: number
  createdExpenses: number
  mergedExpenses: number
} | null>(null)

watch(() => props.defaultMonthKey, (value) => {
  if (!statementImportFallbackMonthKey.value) {
    statementImportFallbackMonthKey.value = value
  }
})

function monthLabel(key: string) {
  const [year, month] = key.split('-').map(Number)
  if (!year || !month) return key
  return `${MONTH_NAMES[month - 1]} ${year}`
}

function detectStatementSource(fileName: string, text: string): StatementSource {
  const lowerFileName = fileName.toLowerCase()
  const normalized = text.trim().slice(0, 120).toLowerCase()

  if (lowerFileName.endsWith('.ofx') || normalized.includes('<ofx') || normalized.includes('<stmttrn>')) {
    return 'ofx'
  }

  return 'csv'
}

const statementImportMonthOptions = computed(() => {
  const keys = new Set<string>([props.defaultMonthKey, ...Object.keys(store.months)])

  return Array.from(keys)
    .sort((left, right) => right.localeCompare(left))
    .map(key => ({
      key,
      label: monthLabel(key),
    }))
})

const statementImportPreviewRows = computed(() =>
  statementImportRows.value.map((row) => ({
    ...row,
    monthKey: statementImportForceMonth.value ? statementImportFallbackMonthKey.value : row.monthKey,
  })),
)

const statementImportStats = computed(() => {
  const rows = statementImportPreviewRows.value
  const incomeCount = rows.filter(row => row.direction === 'income').length
  const expenseCount = rows.length - incomeCount
  const totalAmount = rows.reduce((sum, row) => sum + row.absoluteAmount, 0)
  const months = new Set(rows.map(row => row.monthKey))

  return {
    totalRows: rows.length,
    incomeCount,
    expenseCount,
    totalAmount,
    monthsCount: months.size,
  }
})

function statementImportDirectionLabel(direction: StatementImportSuggestion['direction']) {
  return direction === 'income' ? 'Entrada' : 'Saida'
}

function statementImportConfidenceLabel(confidence: StatementImportSuggestion['confidence']) {
  if (confidence === 'high') return 'Alta'
  if (confidence === 'medium') return 'Media'
  return 'Baixa'
}

function statementImportConfidenceClass(confidence: StatementImportSuggestion['confidence']) {
  if (confidence === 'high') return 'soft-success'
  if (confidence === 'medium') return 'soft-warning'
  return 'soft-danger'
}

function statementImportDirectionClass(direction: StatementImportSuggestion['direction']) {
  return direction === 'income' ? 'soft-success' : 'surface-panel'
}

function statementImportCategoryLabel(category: StatementImportSuggestion['suggestedCategory']) {
  if (category === 'cards') return 'Cartoes'
  if (category === 'fixed') return 'Fixos'
  if (category === 'loans') return 'Emprestimos'
  if (category === 'variable') return 'Variaveis'
  return 'Sem categoria'
}

function fmt(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

async function handleStatementImportFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  statementImportError.value = ''
  statementImportSummary.value = null

  if (!file) {
    statementImportRows.value = []
    statementImportFileName.value = ''
    statementImportDetectedSource.value = null
    return
  }

  const text = await file.text()
  const source = detectStatementSource(file.name, text)
  const transactions = source === 'ofx'
    ? parseOfxStatement(text)
    : parseCsvStatement(text)

  if (!transactions.length) {
    statementImportRows.value = []
    statementImportFileName.value = file.name
    statementImportDetectedSource.value = source
    statementImportError.value = 'Nao encontrei lancamentos validos nesse arquivo.'
    return
  }

  statementImportRows.value = buildStatementSuggestions({
    transactions,
    defaultMonthKey: statementImportFallbackMonthKey.value,
  })
  statementImportDetectedSource.value = source
  statementImportFileName.value = file.name
}

function clearStatementImport() {
  statementImportFileName.value = ''
  statementImportDetectedSource.value = null
  statementImportRows.value = []
  statementImportError.value = ''
  statementImportSummary.value = null
}

function applyStatementImport() {
  if (!statementImportPreviewRows.value.length) return

  statementImportSummary.value = importStatementSuggestions(statementImportPreviewRows.value)
  statementImportRows.value = []
  statementImportFileName.value = ''
  statementImportDetectedSource.value = null
  statementImportError.value = ''
}
</script>

<template>
  <article class="statement_import card">
    <div class="statement_import_header">
      <div>
        <div class="statement_import_eyebrow s-accent">Fase 17</div>
        <h2 class="statement_import_title">Importacao de extrato</h2>
        <p class="statement_import_text s-muted">
          Leia OFX ou CSV, gere sugestoes de categoria e importe sem gravar totais prontos.
        </p>
      </div>

      <div v-if="statementImportDetectedSource" class="statement_import_source soft-accent-subtle">
        <span class="statement_import_source_label s-faint">Fonte detectada</span>
        <strong class="statement_import_source_value s-text">{{ statementImportDetectedSource.toUpperCase() }}</strong>
      </div>
    </div>

    <div class="statement_import_controls">
      <label class="statement_import_field">
        <span class="label">Arquivo</span>
        <input
          class="input"
          type="file"
          accept=".csv,.ofx,text/csv,application/x-ofx"
          @change="handleStatementImportFile"
        >
      </label>

      <label class="statement_import_field">
        <span class="label">Mes fallback</span>
        <select v-model="statementImportFallbackMonthKey" class="input">
          <option v-for="option in statementImportMonthOptions" :key="option.key" :value="option.key">
            {{ option.label }}
          </option>
        </select>
      </label>
    </div>

    <label class="statement_import_toggle surface-panel">
      <input v-model="statementImportForceMonth" type="checkbox">
      <div>
        <strong class="statement_import_toggle_title s-text">Forcar tudo para o mes selecionado</strong>
        <p class="statement_import_toggle_text s-faint">
          Use quando o arquivo vier sem data boa ou quando quiser consolidar um unico ciclo.
        </p>
      </div>
    </label>

    <div v-if="statementImportFileName" class="statement_import_file surface-panel">
      <span class="statement_import_file_label s-faint">Arquivo carregado</span>
      <strong class="statement_import_file_name s-text">{{ statementImportFileName }}</strong>
    </div>

    <div v-if="statementImportStats.totalRows > 0" class="statement_import_stats">
      <div class="statement_import_stat surface-panel">
        <span class="statement_import_stat_label s-faint">Lancamentos</span>
        <strong class="statement_import_stat_value s-text">{{ statementImportStats.totalRows }}</strong>
      </div>
      <div class="statement_import_stat surface-panel">
        <span class="statement_import_stat_label s-faint">Entradas</span>
        <strong class="statement_import_stat_value s-success">{{ statementImportStats.incomeCount }}</strong>
      </div>
      <div class="statement_import_stat surface-panel">
        <span class="statement_import_stat_label s-faint">Saidas</span>
        <strong class="statement_import_stat_value s-text">{{ statementImportStats.expenseCount }}</strong>
      </div>
      <div class="statement_import_stat surface-panel">
        <span class="statement_import_stat_label s-faint">Meses</span>
        <strong class="statement_import_stat_value s-text">{{ statementImportStats.monthsCount }}</strong>
      </div>
      <div class="statement_import_stat surface-panel">
        <span class="statement_import_stat_label s-faint">Volume bruto</span>
        <strong class="statement_import_stat_value s-text">{{ fmt(statementImportStats.totalAmount) }}</strong>
      </div>
    </div>

    <p v-if="statementImportError" class="statement_import_feedback soft-danger">
      {{ statementImportError }}
    </p>

    <div v-if="statementImportSummary" class="statement_import_feedback soft-success">
      <strong class="statement_import_feedback_title">Importacao concluida</strong>
      <span>{{ statementImportSummary.importedIncome }} entradas, {{ statementImportSummary.createdExpenses }} despesas criadas e {{ statementImportSummary.mergedExpenses }} despesas conciliadas.</span>
    </div>

    <div v-if="statementImportPreviewRows.length > 0" class="statement_import_preview">
      <div class="statement_import_preview_header">
        <div>
          <h3 class="statement_import_preview_title">Preview da importacao</h3>
          <p class="statement_import_preview_text s-faint">
            Revise a sugestao de categoria, o mes alvo e a confianca antes de importar.
          </p>
        </div>

        <div class="statement_import_actions">
          <button type="button" class="btn-ghost" @click="clearStatementImport">Limpar</button>
          <button type="button" class="btn-primary" @click="applyStatementImport">Importar lancamentos</button>
        </div>
      </div>

      <div class="statement_import_list">
        <div
          v-for="row in statementImportPreviewRows.slice(0, 18)"
          :key="row.id"
          class="statement_import_item surface-panel"
        >
          <div class="statement_import_item_main">
            <div>
              <p class="statement_import_item_name s-text">{{ row.description }}</p>
              <p class="statement_import_item_meta s-faint">
                {{ monthLabel(row.monthKey) }}
                <template v-if="row.date"> · {{ row.date }}</template>
                <template v-if="row.account"> · {{ row.account }}</template>
              </p>
            </div>

            <strong :class="row.direction === 'income' ? 's-success' : 's-text'">
              {{ row.direction === 'income' ? '+' : '-' }}{{ fmt(row.absoluteAmount) }}
            </strong>
          </div>

          <div class="statement_import_item_footer">
            <span class="statement_import_badge" :class="statementImportDirectionClass(row.direction)">
              {{ statementImportDirectionLabel(row.direction) }}
            </span>
            <span class="statement_import_badge surface-panel">
              {{ statementImportCategoryLabel(row.suggestedCategory) }}
            </span>
            <span class="statement_import_badge" :class="statementImportConfidenceClass(row.confidence)">
              {{ statementImportConfidenceLabel(row.confidence) }}
            </span>
            <span
              v-for="tag in row.tags"
              :key="`${row.id}-${tag}`"
              class="statement_import_badge"
              :class="{
                essencial: 'soft-success',
                lazer: 'soft-warning',
                pode_cortar: 'soft-danger',
              }[tag]"
            >
              {{ tag.replace('_', ' ') }}
            </span>
          </div>
        </div>
      </div>

      <p v-if="statementImportPreviewRows.length > 18" class="statement_import_preview_more s-faint">
        Mostrando os 18 primeiros de {{ statementImportPreviewRows.length }} lancamentos.
      </p>
    </div>
  </article>
</template>

<style scoped lang="scss">
.statement_import {
  display: grid;
  gap: 1rem;
}

.statement_import_header,
.statement_import_preview_header,
.statement_import_item_main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.9rem;
}

.statement_import_controls,
.statement_import_stats {
  display: grid;
  gap: 0.85rem;
}

.statement_import_controls {
  grid-template-columns: minmax(0, 1.4fr) minmax(12rem, 0.8fr);
}

.statement_import_stats {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.statement_import_field {
  display: grid;
  gap: 0.4rem;
}

.statement_import_eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.statement_import_title {
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--color-text);
}

.statement_import_source,
.statement_import_toggle,
.statement_import_file,
.statement_import_stat,
.statement_import_feedback,
.statement_import_item {
  display: grid;
  gap: 0.25rem;
  padding: 0.9rem 1rem;
  border-radius: 1rem;
}

.statement_import_toggle {
  grid-template-columns: auto minmax(0, 1fr);
  align-items: flex-start;
  gap: 0.85rem;
}

.statement_import_toggle input {
  margin-top: 0.25rem;
}

.statement_import_preview {
  display: grid;
  gap: 0.9rem;
}

.statement_import_actions,
.statement_import_item_footer {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.statement_import_list {
  display: grid;
  gap: 0.7rem;
  max-height: 34rem;
  overflow: auto;
  padding-right: 0.2rem;
}

.statement_import_badge {
  padding: 0.24rem 0.55rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
}

@media (max-width: 960px) {
  .statement_import_controls,
  .statement_import_stats {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 767px) {
  .statement_import_header,
  .statement_import_preview_header,
  .statement_import_item_main {
    flex-direction: column;
  }

  .statement_import_controls,
  .statement_import_stats {
    grid-template-columns: 1fr;
  }
}
</style>
