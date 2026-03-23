<script setup lang="ts">
import { Bar } from 'vue-chartjs'
import {
  Chart as ChartJS,
  BarController,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(BarController, CategoryScale, LinearScale, BarElement, Tooltip, Legend)

const props = withDefaults(defineProps<{
  items: Array<{
    label: string
    value: number
    colorVar?: string
  }>
  valueMode?: 'currency' | 'number' | 'percent'
}>(), {
  valueMode: 'number',
})

const { getCssVar, getCssVarAlpha } = useChartTheme()

function formatValue(value: number) {
  if (props.valueMode === 'currency') {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  }

  if (props.valueMode === 'percent') {
    return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
  }

  return value.toLocaleString('pt-BR')
}

const chartData = computed(() => ({
  labels: props.items.map(item => item.label),
  datasets: [{
    label: 'Valor',
    data: props.items.map(item => item.value),
    backgroundColor: props.items.map(item => getCssVarAlpha(item.colorVar || '--color-accent', 0.78)),
    borderColor: props.items.map(item => getCssVar(item.colorVar || '--color-accent')),
    borderWidth: 1,
    borderRadius: 8,
    borderSkipped: false,
    maxBarThickness: 18,
  }],
}))

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  indexAxis: 'y' as const,
  scales: {
    x: {
      beginAtZero: true,
      grid: { color: getCssVarAlpha('--color-border', 0.28) },
      ticks: {
        color: getCssVar('--color-text-faint'),
        font: { size: 11 },
        callback: (value: any) => {
          if (props.valueMode === 'currency') return `R$${value}`
          if (props.valueMode === 'percent') return `${value}%`
          return value
        },
      },
      border: { color: getCssVarAlpha('--color-border', 0.45) },
    },
    y: {
      grid: { display: false },
      ticks: {
        color: getCssVar('--color-text-2'),
        font: { size: 11 },
      },
      border: { display: false },
    },
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: getCssVarAlpha('--color-surface', 0.96),
      borderColor: getCssVarAlpha('--color-border-2', 0.9),
      borderWidth: 1,
      titleColor: getCssVar('--color-text'),
      bodyColor: getCssVar('--color-text-2'),
      padding: 10,
      callbacks: {
        label: (ctx: any) => ` ${formatValue(ctx.parsed.x)}`,
      },
    },
  },
}))
</script>

<template>
  <div class="relative w-full h-full">
    <Bar :data="chartData" :options="(chartOptions as any)" />
  </div>
</template>
