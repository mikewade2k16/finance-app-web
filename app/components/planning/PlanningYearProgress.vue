<script setup lang="ts">
import type { PlanningYearProgressItem } from '~/types/planning'

const props = defineProps<{
  items: PlanningYearProgressItem[]
}>()
</script>

<template>
  <div class="planning_year_progress">
    <div class="planning_year_progress_track">
      <span
        v-for="item in props.items"
        :key="item.key"
        class="planning_year_progress_segment"
        :class="[
          `planning_year_progress_segment--${item.state}`,
          { 'planning_year_progress_segment--current': item.isCurrent },
        ]"
        :title="item.label"
      />
    </div>

    <div class="planning_year_progress_labels">
      <span class="planning_year_progress_label s-faint">Jan</span>
      <span class="planning_year_progress_label s-faint">Dez</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.planning_year_progress {
  display: grid;
  gap: 0.25rem;
}

.planning_year_progress_track {
  display: flex;
  gap: 0.15rem;
}

.planning_year_progress_segment {
  flex: 1 1 0;
  height: 0.42rem;
  border-radius: 999px;
  background: var(--color-surface-3);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.planning_year_progress_segment--finalized,
.planning_year_progress_segment--settled {
  background: var(--color-success);
}

.planning_year_progress_segment--partial {
  background: var(--color-warning);
}

.planning_year_progress_segment--pending {
  background: var(--color-danger);
}

.planning_year_progress_segment--planned {
  background: var(--color-accent);
}

.planning_year_progress_segment--projected {
  background: var(--color-text-faint);
  opacity: 0.55;
}

.planning_year_progress_segment--current {
  box-shadow: 0 0 0 2px var(--color-bg), 0 0 0 3px var(--color-accent);
  transform: translateY(-1px);
}

.planning_year_progress_labels {
  display: flex;
  justify-content: space-between;
}

.planning_year_progress_label {
  font-size: 0.68rem;
}
</style>
