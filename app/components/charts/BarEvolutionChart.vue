<script setup lang="ts">
import { Bar } from 'vue-chartjs'
import {
  Chart as ChartJS,
  BarController,
  CategoryScale,
  LinearScale,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(BarController, CategoryScale, LinearScale, BarElement, LineController, LineElement, PointElement, Tooltip, Legend)

const props = defineProps<{
  months: Array<{
    label: string
    total: number
    paid: number
    income?: number
  }>
}>()

const { getCssVar, getCssVarAlpha } = useChartTheme()

const chartData = computed(() => {
  const accentColor = getCssVar('--color-accent')
  const successColor = getCssVar('--color-success')

  return {
    labels: props.months.map(month => month.label),
    datasets: [
      {
        label: 'Total',
        data: props.months.map(month => month.total),
        backgroundColor: getCssVarAlpha('--color-accent', 0.7),
        borderColor: accentColor,
        borderWidth: 1,
        borderRadius: 6,
        borderSkipped: false,
      },
      {
        label: 'Pago',
        data: props.months.map(month => month.paid),
        backgroundColor: getCssVarAlpha('--color-success', 0.7),
        borderColor: successColor,
        borderWidth: 1,
        borderRadius: 6,
        borderSkipped: false,
      },
      {
        label: 'Entradas',
        data: props.months.map(month => month.income || 0),
        backgroundColor: getCssVarAlpha('--color-success', 0.15),
        borderColor: successColor,
        borderWidth: 2,
        borderRadius: 6,
        borderSkipped: false,
        type: 'line' as const,
        tension: 0.4,
        pointBackgroundColor: successColor,
        pointRadius: 4,
        fill: false,
      },
    ],
  }
})

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index' as const, intersect: false },
  scales: {
    x: {
      grid: { color: getCssVarAlpha('--color-border', 0.3) },
      ticks: { color: getCssVar('--color-text-faint'), font: { size: 11 } },
      border: { color: getCssVarAlpha('--color-border', 0.4) },
    },
    y: {
      grid: { color: getCssVarAlpha('--color-border', 0.3) },
      ticks: {
        color: getCssVar('--color-text-faint'),
        font: { size: 11 },
        callback: (value: any) => `R$${(value / 1000).toFixed(0)}k`,
      },
      border: { color: getCssVarAlpha('--color-border', 0.4) },
    },
  },
  plugins: {
    legend: {
      labels: {
        color: getCssVar('--color-text-faint'),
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
        label: (ctx: any) => {
          const value = ctx.parsed.y
          return ` ${ctx.dataset.label}: ${value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`
        },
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
