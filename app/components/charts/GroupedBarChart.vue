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

type ValueMode = 'currency' | 'number' | 'percent'

const props = withDefaults(defineProps<{
  labels: string[]
  datasets: Array<{
    label: string
    values: number[]
    colorVar?: string
    alpha?: number
  }>
  valueMode?: ValueMode
}>(), {
  valueMode: 'currency',
})

const { getCssVar, getCssVarAlpha } = useChartTheme()

function formatShort(value: number) {
  if (props.valueMode === 'percent') {
    return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%`
  }

  if (props.valueMode === 'currency') {
    if (Math.abs(value) >= 1000) {
      return `R$${(value / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`
    }

    return `R$${value.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
  }

  return value.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
}

function formatValue(value: number) {
  if (props.valueMode === 'percent') {
    return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
  }

  if (props.valueMode === 'currency') {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  }

  return value.toLocaleString('pt-BR')
}

const chartData = computed(() => ({
  labels: props.labels,
  datasets: props.datasets.map((dataset) => {
    const colorVar = dataset.colorVar || '--color-accent'

    return {
      label: dataset.label,
      data: dataset.values,
      backgroundColor: getCssVarAlpha(colorVar, dataset.alpha ?? 0.75),
      borderColor: getCssVar(colorVar),
      borderWidth: 1,
      borderRadius: 8,
      borderSkipped: false,
      maxBarThickness: 26,
    }
  }),
}))

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index' as const, intersect: false },
  scales: {
    x: {
      grid: { color: getCssVarAlpha('--color-border', 0.24) },
      ticks: {
        color: getCssVar('--color-text-faint'),
        font: { size: 11 },
      },
      border: { color: getCssVarAlpha('--color-border', 0.45) },
    },
    y: {
      beginAtZero: true,
      grid: { color: getCssVarAlpha('--color-border', 0.28) },
      ticks: {
        color: getCssVar('--color-text-faint'),
        font: { size: 11 },
        callback: (value: any) => formatShort(Number(value)),
      },
      border: { color: getCssVarAlpha('--color-border', 0.45) },
    },
  },
  plugins: {
    legend: {
      labels: {
        color: getCssVar('--color-text-muted'),
        font: { size: 12 },
        usePointStyle: true,
        pointStyleWidth: 8,
      },
    },
    tooltip: {
      backgroundColor: getCssVarAlpha('--color-surface', 0.96),
      borderColor: getCssVarAlpha('--color-border-2', 0.9),
      borderWidth: 1,
      titleColor: getCssVar('--color-text'),
      bodyColor: getCssVar('--color-text-2'),
      padding: 10,
      callbacks: {
        label: (ctx: any) => ` ${ctx.dataset.label}: ${formatValue(ctx.parsed.y)}`,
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
