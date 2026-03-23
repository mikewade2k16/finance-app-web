<script setup lang="ts">
import { Doughnut } from 'vue-chartjs'
import {
  Chart as ChartJS,
  DoughnutController,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(DoughnutController, ArcElement, Tooltip, Legend)

interface Segment {
  label: string
  value: number
  colorVar: string
}

const props = withDefaults(defineProps<{
  segments: Segment[]
  cutout?: string
  valueMode?: 'currency' | 'number'
}>(), {
  cutout: '72%',
  valueMode: 'number',
})

const { getCssVar, getCssVarAlpha } = useChartTheme()

function formatValue(value: number) {
  if (props.valueMode === 'currency') {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  }

  return value.toLocaleString('pt-BR')
}

const visibleSegments = computed(() => props.segments.filter(segment => segment.value > 0))

const chartData = computed(() => {
  const segments = visibleSegments.value.length
    ? visibleSegments.value
    : [{ label: 'Sem dados', value: 1, colorVar: '--color-surface-3' }]

  return {
    labels: segments.map(segment => segment.label),
    datasets: [{
      data: segments.map(segment => segment.value),
      backgroundColor: segments.map(segment => getCssVarAlpha(segment.colorVar, 0.88)),
      borderColor: segments.map(segment => getCssVar(segment.colorVar)),
      borderWidth: 2,
      hoverOffset: visibleSegments.value.length ? 6 : 0,
    }],
  }
})

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  cutout: props.cutout,
  plugins: {
    legend: { display: false },
    tooltip: {
      enabled: visibleSegments.value.length > 0,
      backgroundColor: getCssVarAlpha('--color-surface', 0.96),
      borderColor: getCssVarAlpha('--color-border-2', 0.9),
      borderWidth: 1,
      titleColor: getCssVar('--color-text'),
      bodyColor: getCssVar('--color-text-2'),
      padding: 10,
      callbacks: {
        label: (ctx: any) => `${ctx.label}: ${formatValue(ctx.parsed)}`,
      },
    },
  },
}))
</script>

<template>
  <div class="relative w-full h-full">
    <Doughnut :data="chartData" :options="(chartOptions as any)" />
    <div v-if="$slots.default" class="absolute inset-0 flex items-center justify-center pointer-events-none">
      <slot />
    </div>
  </div>
</template>
