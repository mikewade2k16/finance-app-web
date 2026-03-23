<script setup lang="ts">
const props = defineProps<{
  total: number
  paid: number
  remaining: number
  totalIncome: number
  byCategory: Record<string, number>
}>()

const catMeta: Record<string, { label: string; icon: string; colorVar: string }> = {
  cards:    { label: 'Cartões',     icon: '💳', colorVar: 'var(--color-cards)'    },
  fixed:    { label: 'Fixos',       icon: '🏠', colorVar: 'var(--color-fixed)'    },
  loans:    { label: 'Empréstimos', icon: '📋', colorVar: 'var(--color-loans)'    },
  variable: { label: 'Gastos',      icon: '🛒', colorVar: 'var(--color-variable)' },
}

const balance = computed(() => props.totalIncome - props.total)
const paidPct = computed(() => props.total > 0 ? Math.round((props.paid / props.total) * 100) : 0)

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
</script>

<template>
  <div class="card space-y-4">
    <!-- Totals -->
    <div class="grid grid-cols-3 gap-3 text-center">
      <div>
        <div class="text-xs s-muted mb-1">Gastos</div>
        <div class="font-mono font-bold text-lg s-text">{{ fmt(total) }}</div>
      </div>
      <div class="border-x s-border">
        <div class="text-xs s-muted mb-1">Pago</div>
        <div class="font-mono font-bold text-lg s-success">{{ fmt(paid) }}</div>
      </div>
      <div>
        <div class="text-xs s-muted mb-1">Falta</div>
        <div class="font-mono font-bold text-lg s-danger">{{ fmt(remaining) }}</div>
      </div>
    </div>

    <!-- Progress bar -->
    <div v-if="total > 0">
      <div class="flex justify-between text-xs s-muted mb-1">
        <span>Pagamento</span><span>{{ paidPct }}%</span>
      </div>
      <div class="h-2 rounded-full overflow-hidden" style="background-color: var(--color-surface-2);">
        <div
          class="h-full rounded-full transition-all duration-500"
          :style="{ width: `${paidPct}%`, backgroundColor: paidPct === 100 ? 'var(--color-success)' : 'var(--color-accent)' }"
        />
      </div>
    </div>

    <!-- Income / balance -->
    <div v-if="totalIncome > 0" class="pt-1 border-t s-border grid grid-cols-2 gap-3">
      <div>
        <div class="text-xs s-muted mb-1">Entradas</div>
        <div class="font-mono font-semibold text-sm" style="color: var(--color-success);">{{ fmt(totalIncome) }}</div>
      </div>
      <div>
        <div class="text-xs s-muted mb-1">Sobra / Falta</div>
        <div class="font-mono font-semibold text-sm" :class="balance >= 0 ? 's-success' : 's-danger'">
          {{ balance >= 0 ? '+' : '' }}{{ fmt(balance) }}
        </div>
      </div>
    </div>

    <!-- By category -->
    <div class="pt-1 border-t s-border grid grid-cols-2 gap-2">
      <div v-for="(amount, cat) in byCategory" :key="cat" class="flex items-center justify-between">
        <div class="flex items-center gap-1.5">
          <span class="text-sm">{{ catMeta[cat]?.icon }}</span>
          <span class="text-xs s-muted">{{ catMeta[cat]?.label }}</span>
        </div>
        <span class="font-mono text-xs font-semibold" :style="{ color: catMeta[cat]?.colorVar }">
          {{ fmt(amount) }}
        </span>
      </div>
    </div>
  </div>
</template>
