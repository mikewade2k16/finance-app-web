<script setup lang="ts">
import type { PlanningStatTone } from '~/types/planning'

const props = withDefaults(defineProps<{
  label: string
  value: string
  caption: string
  tone?: PlanningStatTone
}>(), {
  tone: 'default',
})
</script>

<template>
  <article class="planning_summary_stat surface-panel" :class="`planning_summary_stat--${props.tone}`">
    <p class="planning_summary_stat_label s-muted">{{ props.label }}</p>
    <p class="planning_summary_stat_value">{{ props.value }}</p>
    <p class="planning_summary_stat_caption s-faint">{{ props.caption }}</p>
  </article>
</template>

<style scoped lang="scss">
.planning_summary_stat {
  display: grid;
  gap: 0.25rem;
  padding: 0.75rem 0.85rem;
  border-radius: 0.85rem;
}

.planning_summary_stat_label,
.planning_summary_stat_caption {
  font-size: 0.7rem;
  line-height: 1.25;
}

.planning_summary_stat_value {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, Courier New, monospace;
  font-size: 1rem;
  font-weight: 800;
  line-height: 1.05;
  color: var(--color-text);
}

.planning_summary_stat--success .planning_summary_stat_value {
  color: var(--color-success);
}

.planning_summary_stat--danger .planning_summary_stat_value {
  color: var(--color-danger);
}
</style>
