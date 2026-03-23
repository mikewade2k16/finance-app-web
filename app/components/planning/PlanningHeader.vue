<script setup lang="ts">
const props = defineProps<{
  selectedYear: number
}>()

const emit = defineEmits<{
  export: []
  'update:selectedYear': [value: number]
}>()

function updateYear(nextYear: number) {
  emit('update:selectedYear', nextYear)
}
</script>

<template>
  <header class="planning_header">
    <div class="planning_header_intro">
      <h1 class="planning_header_title s-text">Planejamento</h1>
      <p class="planning_header_description s-muted">
        Visao anual de despesas, entradas e saldo projetado.
      </p>
    </div>

    <div class="planning_header_actions">
      <button
        type="button"
        class="planning_header_export btn-ghost btn-sm btn-icon"
        title="Exportar CSV do ano"
        @click="emit('export')"
      >
        <svg class="planning_header_export_icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      </button>

      <div class="planning_header_year_control">
        <button
          type="button"
          class="planning_header_year_button"
          aria-label="Ano anterior"
          @click="updateYear(props.selectedYear - 1)"
        >
          <svg class="planning_header_year_icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <span class="planning_header_year_value s-text">{{ props.selectedYear }}</span>

        <button
          type="button"
          class="planning_header_year_button"
          aria-label="Proximo ano"
          @click="updateYear(props.selectedYear + 1)"
        >
          <svg class="planning_header_year_icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped lang="scss">
.planning_header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.85rem;
}

.planning_header_intro {
  display: grid;
  gap: 0.2rem;
}

.planning_header_title {
  font-size: clamp(1.55rem, 2.2vw, 1.95rem);
  font-weight: 800;
  line-height: 1.05;
}

.planning_header_description {
  font-size: 0.82rem;
}

.planning_header_actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.planning_header_export {
  width: 2.2rem;
  height: 2.2rem;
}

.planning_header_export_icon,
.planning_header_year_icon {
  width: 0.95rem;
  height: 0.95rem;
}

.planning_header_year_control {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.35rem;
  border: 1px solid var(--color-border);
  border-radius: 0.8rem;
  background: var(--color-surface);
}

.planning_header_year_button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.8rem;
  height: 1.8rem;
  border: 0;
  border-radius: 0.6rem;
  background: transparent;
  color: var(--color-text-muted);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.planning_header_year_button:hover {
  background: var(--color-surface-2);
  color: var(--color-text);
}

.planning_header_year_value {
  min-width: 3.2rem;
  font-size: 0.92rem;
  font-weight: 800;
  text-align: center;
}

@media (max-width: 767px) {
  .planning_header,
  .planning_header_actions {
    flex-direction: column;
    align-items: stretch;
  }

  .planning_header_actions {
    width: 100%;
  }

  .planning_header_export {
    width: 100%;
    height: 2.35rem;
  }

  .planning_header_year_control {
    justify-content: space-between;
  }
}
</style>
