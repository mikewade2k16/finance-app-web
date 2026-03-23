<script setup lang="ts">
import type { PlanningMonthCardViewModel } from '~/types/planning'

const props = defineProps<{
  item: PlanningMonthCardViewModel
}>()

const emit = defineEmits<{
  create: [year: number, month: number]
}>()

function fmt(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const cardClasses = computed(() => [
  `planning_month_card--${props.item.state}`,
  {
    'planning_month_card--current': props.item.isCurrent,
    'planning_month_card--filled': props.item.hasData,
    'planning_month_card--draft': !props.item.hasData,
  },
])

const dotClasses = computed(() => `planning_month_card_dot--${props.item.state}`)

const statusLabelClasses = computed(() => ({
  'planning_month_card_status_label--current': props.item.isCurrent && props.item.hasData,
}))

const balanceClasses = computed(() => ({
  'planning_month_card_balance--positive': props.item.balance >= 0,
  'planning_month_card_balance--negative': props.item.balance < 0,
}))

const footerClasses = computed(() => ({
  'planning_month_card_footer--success': props.item.state === 'finalized' || props.item.state === 'settled',
  'planning_month_card_footer--warning': props.item.state === 'partial',
  'planning_month_card_footer--danger': props.item.state === 'pending',
  'planning_month_card_footer--muted': props.item.state === 'projected' || props.item.state === 'empty' || props.item.state === 'planned',
}))
</script>

<template>
  <NuxtLink
    v-if="props.item.hasData"
    :to="props.item.link"
    class="planning_month_card planning_month_card--interactive"
    :class="cardClasses"
  >
    <div class="planning_month_card_header">
      <div class="planning_month_card_intro">
        <div class="planning_month_card_status">
          <span class="planning_month_card_dot" :class="dotClasses" />
          <span class="planning_month_card_status_label s-muted" :class="statusLabelClasses">{{ props.item.statusLabel }}</span>
        </div>
        <p class="planning_month_card_month s-text">{{ props.item.monthShortLabel }}</p>
      </div>

      <svg class="planning_month_card_icon s-faint" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
      </svg>
    </div>

    <div class="planning_month_card_total">
      <p class="planning_month_card_amount s-text">{{ fmt(props.item.totalExpense) }}</p>
      <p class="planning_month_card_caption s-faint">despesas</p>
    </div>

    <div v-if="props.item.actualIncome > 0" class="planning_month_card_income">
      <span class="planning_month_card_income_value s-success">entrada {{ fmt(props.item.actualIncome) }}</span>
      <span class="planning_month_card_balance" :class="balanceClasses">
        {{ props.item.balance >= 0 ? '+' : '' }}{{ fmt(props.item.balance) }}
      </span>
    </div>

    <div v-if="props.item.categorySegments.length > 0" class="planning_month_card_categories">
      <span
        v-for="segment in props.item.categorySegments"
        :key="segment.key"
        class="planning_month_card_categories_segment"
        :class="`planning_month_card_categories_segment--${segment.key}`"
        :style="{ '--planning-segment-width': `${segment.width}%` }"
      />
    </div>

    <div v-if="props.item.totalExpense > 0" class="planning_month_card_progress">
      <span
        class="planning_month_card_progress_fill"
        :class="{ 'planning_month_card_progress_fill--success': props.item.remaining === 0 }"
        :style="{ '--planning-progress': `${props.item.progressPercent}%` }"
      />
    </div>

    <p v-if="props.item.footerLabel" class="planning_month_card_footer" :class="footerClasses">
      {{ props.item.footerLabel }}
    </p>
  </NuxtLink>

  <button
    v-else
    type="button"
    class="planning_month_card planning_month_card--interactive planning_month_card--button"
    :class="cardClasses"
    @click="emit('create', props.item.year, props.item.month)"
  >
    <div class="planning_month_card_header">
      <div class="planning_month_card_intro">
        <div class="planning_month_card_status">
          <span class="planning_month_card_dot" :class="dotClasses" />
          <span class="planning_month_card_status_label s-muted">{{ props.item.statusLabel }}</span>
        </div>
        <p class="planning_month_card_month s-text">{{ props.item.monthShortLabel }}</p>
      </div>

      <svg class="planning_month_card_icon planning_month_card_icon--create" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
      </svg>
    </div>

    <template v-if="props.item.hasProjected">
      <div class="planning_month_card_total">
        <p class="planning_month_card_amount s-text">{{ fmt(props.item.totalExpense) }}</p>
        <p class="planning_month_card_caption s-faint">projetado por templates</p>
      </div>

      <div v-if="props.item.projectedIncome > 0" class="planning_month_card_income">
        <span class="planning_month_card_income_value planning_month_card_income_value--muted">entrada {{ fmt(props.item.projectedIncome) }}</span>
        <span class="planning_month_card_balance" :class="balanceClasses">
          {{ props.item.balance >= 0 ? '+' : '' }}{{ fmt(props.item.balance) }}
        </span>
      </div>
    </template>

    <div v-else class="planning_month_card_empty">
      <span class="planning_month_card_empty_label s-faint">Criar mes</span>
    </div>
  </button>
</template>

<style scoped lang="scss">
.planning_month_card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  width: 100%;
  min-height: 100%;
  padding: 0.8rem;
  border: 1px solid var(--color-border);
  border-radius: 0.9rem;
  background: var(--color-surface);
  text-align: left;
  text-decoration: none;
  transition: transform 0.16s ease, border-color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
}

.planning_month_card--button {
  appearance: none;
}

.planning_month_card--interactive:hover {
  transform: translateY(-2px);
}

.planning_month_card--current {
  box-shadow: 0 0 0 2px var(--color-accent-dim), 0 0 0 3px var(--color-accent);
}

.planning_month_card--finalized {
  border-color: color-mix(in srgb, var(--color-success) 30%, var(--color-border));
  background: color-mix(in srgb, var(--color-success) 8%, var(--color-surface));
}

.planning_month_card--settled {
  border-color: color-mix(in srgb, var(--color-success) 25%, var(--color-border));
  background: color-mix(in srgb, var(--color-success) 5%, var(--color-surface));
}

.planning_month_card--partial {
  border-color: color-mix(in srgb, var(--color-warning) 25%, var(--color-border));
  background: color-mix(in srgb, var(--color-warning) 5%, var(--color-surface));
}

.planning_month_card--planned {
  border-color: color-mix(in srgb, var(--color-accent) 25%, var(--color-border));
  background: color-mix(in srgb, var(--color-accent) 5%, var(--color-surface));
}

.planning_month_card--pending {
  border-color: color-mix(in srgb, var(--color-danger) 25%, var(--color-border));
  background: color-mix(in srgb, var(--color-danger) 5%, var(--color-surface));
}

.planning_month_card--projected,
.planning_month_card--empty {
  border-style: dashed;
}

.planning_month_card_header,
.planning_month_card_income {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.55rem;
}

.planning_month_card_intro,
.planning_month_card_total,
.planning_month_card_empty {
  display: grid;
  gap: 0.15rem;
}

.planning_month_card_status {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.planning_month_card_dot {
  width: 0.42rem;
  height: 0.42rem;
  border-radius: 999px;
  background: var(--color-surface-3);
  flex-shrink: 0;
}

.planning_month_card_dot--finalized,
.planning_month_card_dot--settled {
  background: var(--color-success);
}

.planning_month_card_dot--partial {
  background: var(--color-warning);
}

.planning_month_card_dot--pending {
  background: var(--color-danger);
}

.planning_month_card_dot--planned {
  background: var(--color-accent);
}

.planning_month_card_dot--projected {
  background: var(--color-text-faint);
}

.planning_month_card_status_label {
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.1;
}

.planning_month_card_status_label--current {
  color: var(--color-accent);
}

.planning_month_card_month {
  font-size: 1.15rem;
  font-weight: 800;
  line-height: 1;
}

.planning_month_card_icon {
  width: 0.9rem;
  height: 0.9rem;
  margin-top: 0.05rem;
}

.planning_month_card_icon--create {
  opacity: 0.35;
}

.planning_month_card_amount {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, Courier New, monospace;
  font-size: 0.98rem;
  font-weight: 800;
  line-height: 1;
}

.planning_month_card_caption,
.planning_month_card_income_value,
.planning_month_card_footer,
.planning_month_card_empty_label {
  font-size: 0.68rem;
  line-height: 1.2;
}

.planning_month_card_income_value--muted {
  color: var(--color-success);
  opacity: 0.75;
}

.planning_month_card_balance {
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1.15;
}

.planning_month_card_balance--positive {
  color: var(--color-success);
}

.planning_month_card_balance--negative {
  color: var(--color-danger);
}

.planning_month_card_categories {
  display: flex;
  gap: 0.125rem;
  height: 0.28rem;
  overflow: hidden;
  border-radius: 999px;
}

.planning_month_card_categories_segment {
  width: var(--planning-segment-width);
}

.planning_month_card_categories_segment--cards {
  background: var(--color-cards);
}

.planning_month_card_categories_segment--fixed {
  background: var(--color-fixed);
}

.planning_month_card_categories_segment--loans {
  background: var(--color-loans);
}

.planning_month_card_categories_segment--variable {
  background: var(--color-variable);
}

.planning_month_card_progress {
  height: 0.2rem;
  overflow: hidden;
  border-radius: 999px;
  background: var(--color-surface-3);
}

.planning_month_card_progress_fill {
  display: block;
  width: var(--planning-progress);
  height: 100%;
  border-radius: 999px;
  background: var(--color-accent);
}

.planning_month_card_progress_fill--success {
  background: var(--color-success);
}

.planning_month_card_footer--success {
  color: var(--color-success);
}

.planning_month_card_footer--warning {
  color: var(--color-warning);
}

.planning_month_card_footer--danger {
  color: var(--color-danger);
}

.planning_month_card_footer--muted {
  color: var(--color-text-faint);
}

.planning_month_card_empty {
  flex: 1 1 auto;
  align-content: center;
  justify-items: center;
  min-height: 2.15rem;
}
</style>
