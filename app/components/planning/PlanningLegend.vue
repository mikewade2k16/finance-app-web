<script setup lang="ts">
import type { PlanningLegendItem } from '~/types/planning'

const props = defineProps<{
  items: PlanningLegendItem[]
}>()
</script>

<template>
  <div class="planning_legend">
    <div
      v-for="item in props.items"
      :key="item.label"
      class="planning_legend_item"
    >
      <span class="planning_legend_item_dot" :class="`planning_legend_item_dot--${item.state}`" />
      <span class="planning_legend_item_label s-muted">{{ item.label }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.planning_legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.8rem;
}

.planning_legend_item {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.planning_legend_item_dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 999px;
  background: var(--color-surface-3);
}

.planning_legend_item_dot--finalized,
.planning_legend_item_dot--settled {
  background: var(--color-success);
}

.planning_legend_item_dot--partial {
  background: var(--color-warning);
}

.planning_legend_item_dot--pending {
  background: var(--color-danger);
}

.planning_legend_item_dot--planned {
  background: var(--color-accent);
}

.planning_legend_item_dot--projected {
  background: var(--color-text-faint);
}

.planning_legend_item_label {
  font-size: 0.7rem;
}
</style>
