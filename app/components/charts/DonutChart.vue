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

const props = defineProps<{
  byCategory: Record<string, number>
}>()

const { getCssVar, getCssVarAlpha } = useChartTheme()

const CAT_VAR_MAP: Record<string, string> = {
  cards: '--color-cards',
  fixed: '--color-fixed',
  loans: '--color-loans',
  variable: '--color-variable',
}

const LABELS: Record<string, string> = {
  cards: 'Cartoes',
  fixed: 'Fixos',
  loans: 'Emprestimos',
  variable: 'Gastos',
}

const chartData = computed(() => {
  const entries = Object.entries(props.byCategory).filter(([, value]) => value > 0)

  return {
    labels: entries.map(([key]) => LABELS[key] || key),
    datasets: [{
      data: entries.map(([, value]) => value),
      backgroundColor: entries.map(([key]) => {
        const varName = CAT_VAR_MAP[key]
        return varName ? getCssVarAlpha(varName, 0.85) : getCssVar('--color-text-muted')
      }),
      borderColor: entries.map(([key]) => {
        const varName = CAT_VAR_MAP[key]
        return varName ? getCssVar(varName) : getCssVar('--color-text-muted')
      }),
      borderWidth: 2,
      hoverOffset: 8,
    }],
  }
})

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  cutout: '68%',
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        label: (ctx: any) => {
          const value = ctx.parsed
          return ` ${value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`
        },
      },
      backgroundColor: getCssVarAlpha('--color-surface', 0.96),
      borderColor: getCssVarAlpha('--color-border-2', 0.9),
      borderWidth: 1,
      titleColor: getCssVar('--color-text'),
      bodyColor: getCssVar('--color-text-2'),
      padding: 10,
    },
  },
}))
</script>

<template>
  <div class="relative w-full h-full">
    <Doughnut :data="chartData" :options="(chartOptions as any)" />
  </div>
</template>
