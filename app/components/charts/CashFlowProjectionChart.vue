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
    fullLabel: string
    income: number
    expenses: number
    balance: number
    hasData: boolean
    isCurrent: boolean
  }>
}>()

const { getCssVar, getCssVarAlpha } = useChartTheme()

function fmtShort(value: number) {
  if (Math.abs(value) >= 1000) {
    return `R$${(value / 1000).toFixed(1)}k`
  }

  return `R$${value.toLocaleString('pt-BR')}`
}

function fmtCurrency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const chartData = computed(() => {
  const balanceColor = getCssVar('--color-cards') || getCssVar('--color-accent')

  return {
    labels: props.months.map(month => month.label),
    datasets: [
      {
        label: 'Entradas',
        data: props.months.map(month => month.income),
        backgroundColor: props.months.map(month =>
          month.hasData
            ? getCssVarAlpha('--color-success', month.isCurrent ? 0.92 : 0.7)
            : getCssVarAlpha('--color-success', 0.3)),
        borderColor: props.months.map(month =>
          month.hasData
            ? getCssVar('--color-success')
            : getCssVarAlpha('--color-success', 0.5)),
        borderWidth: 1,
        borderRadius: 8,
        borderSkipped: false,
        maxBarThickness: 26,
      },
      {
        label: 'Gastos',
        data: props.months.map(month => month.expenses),
        backgroundColor: props.months.map(month =>
          month.hasData
            ? getCssVarAlpha('--color-accent', month.isCurrent ? 0.88 : 0.66)
            : getCssVarAlpha('--color-accent', 0.26)),
        borderColor: props.months.map(month =>
          month.hasData
            ? getCssVar('--color-accent')
            : getCssVarAlpha('--color-accent', 0.45)),
        borderWidth: 1,
        borderRadius: 8,
        borderSkipped: false,
        maxBarThickness: 26,
      },
      {
        label: 'Saldo',
        data: props.months.map(month => month.balance),
        type: 'line' as const,
        borderColor: balanceColor,
        backgroundColor: getCssVarAlpha('--color-cards', 0.16) || getCssVarAlpha('--color-accent', 0.16),
        borderWidth: 2,
        tension: 0.35,
        pointRadius: 4,
        pointHoverRadius: 5,
        pointBorderWidth: 2,
        pointBorderColor: getCssVar('--color-surface'),
        pointBackgroundColor: props.months.map(month =>
          month.balance >= 0 ? getCssVar('--color-success') : getCssVar('--color-danger')),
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
      grid: { color: getCssVarAlpha('--color-border', 0.28) },
      ticks: { color: getCssVar('--color-text-faint'), font: { size: 11 } },
      border: { color: getCssVarAlpha('--color-border', 0.45) },
    },
    y: {
      beginAtZero: true,
      grid: { color: getCssVarAlpha('--color-border', 0.28) },
      ticks: {
        color: getCssVar('--color-text-faint'),
        font: { size: 11 },
        callback: (value: any) => fmtShort(Number(value)),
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
        title: (items: any[]) => props.months[items[0]?.dataIndex]?.fullLabel || '',
        label: (ctx: any) => ` ${ctx.dataset.label}: ${fmtCurrency(ctx.parsed.y)}`,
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
