<script setup lang="ts">
import { useThemeStore, PRESET_THEMES } from '~/stores/theme'

const props = defineProps<{
  dropUp?: boolean
}>()

const store = useThemeStore()
const open = ref(false)

// Info unificada (preset ou custom) via getter do store
const current = computed(() => store.currentInfo)

// Lista: presets + todos os temas customizados
const visibleThemes = computed(() => {
  const presets = PRESET_THEMES.map(t => ({ id: t.id, emoji: t.emoji, label: t.label, description: t.description }))
  const customs = store.customThemes.map(t => ({ id: t.id, emoji: t.emoji, label: t.name, description: 'Tema personalizado' }))
  return [...presets, ...customs]
})

function select(id: string) { store.set(id); open.value = false }

onMounted(() => {
  const close = (e: MouseEvent) => {
    if (!(e.target as HTMLElement).closest('.theme-switcher')) open.value = false
  }
  document.addEventListener('click', close)
  onUnmounted(() => document.removeEventListener('click', close))
})
</script>

<template>
  <div class="theme-switcher relative">
    <button
      @click.stop="open = !open"
      class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors s-muted hover:s-text hover:s-surface-2"
      :class="open ? 's-surface-2 s-text' : ''"
    >
      <span class="text-base leading-none">{{ current.emoji }}</span>
      <span class="text-xs">{{ current.label }}</span>
      <svg class="w-3 h-3 opacity-50 transition-transform" :class="open ? 'rotate-180' : ''"
        fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
        <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
      </svg>
    </button>

    <div
      v-if="open"
      class="absolute w-56 rounded-xl border shadow-[var(--shadow-lg)] overflow-hidden z-50"
      :class="props.dropUp ? 'left-0 bottom-full mb-2' : 'right-0 top-full mt-2'"
      style="background-color: var(--color-surface); border-color: var(--color-border);"
    >
      <div class="p-1">
        <button
          v-for="theme in visibleThemes" :key="theme.id"
          @click="select(theme.id)"
          class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors text-left"
          :style="store.current === theme.id
            ? 'background-color: var(--color-accent-dim); color: var(--color-accent);'
            : 'color: var(--color-text-2);'"
          @mouseenter="($el as HTMLElement).style.backgroundColor = store.current === theme.id ? 'var(--color-accent-dim)' : 'var(--color-surface-2)'"
          @mouseleave="($el as HTMLElement).style.backgroundColor = store.current === theme.id ? 'var(--color-accent-dim)' : ''"
        >
          <span class="text-lg leading-none w-6 text-center flex-shrink-0">{{ theme.emoji }}</span>
          <div class="flex-1 min-w-0">
            <div class="font-medium leading-tight">{{ theme.label }}</div>
            <div class="text-xs truncate s-faint">{{ theme.description }}</div>
          </div>
          <svg v-if="store.current === theme.id" class="w-3.5 h-3.5 flex-shrink-0 s-accent"
            fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </button>
      </div>
      <div class="border-t s-border p-2">
        <NuxtLink to="/themes" @click="open = false"
          class="flex items-center gap-2 px-3 py-2 rounded-lg text-xs s-muted hover:s-text hover:s-surface-2 transition-colors">
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
          </svg>
          Personalizar temas
        </NuxtLink>
      </div>
    </div>
  </div>
</template>
