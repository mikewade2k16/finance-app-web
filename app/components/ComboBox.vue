<script setup lang="ts">
export interface ComboOption {
  id: string
  label: string
  sublabel?: string
}

const props = defineProps<{
  modelValue: string
  options: ComboOption[]
  placeholder?: string
  allowCreate?: boolean
  createLabel?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [id: string]
  'create': [name: string]
}>()

const search = ref('')
const open = ref(false)
const inputRef = ref<HTMLInputElement | null>(null)

const selectedLabel = computed(() =>
  props.options.find(o => o.id === props.modelValue)?.label || ''
)

const filtered = computed(() => {
  const q = search.value.toLowerCase().trim()
  if (!q) return props.options
  return props.options.filter(o =>
    o.label.toLowerCase().includes(q) || (o.sublabel || '').toLowerCase().includes(q)
  )
})

const showCreate = computed(() => {
  if (!props.allowCreate || !search.value.trim()) return false
  return !props.options.some(o => o.label.toLowerCase() === search.value.toLowerCase().trim())
})

function openDropdown() {
  search.value = ''
  open.value = true
  nextTick(() => inputRef.value?.focus())
}

function select(id: string) {
  emit('update:modelValue', id)
  open.value = false
  search.value = ''
}

function clear() {
  emit('update:modelValue', '')
}

function createNew() {
  emit('create', search.value.trim())
  open.value = false
  search.value = ''
}

function onBlur() {
  setTimeout(() => { open.value = false; search.value = '' }, 150)
}
</script>

<template>
  <!--
    O dropdown usa position:absolute. Para que não seja cortado pelo modal,
    o modal NÃO deve ter overflow:auto/hidden no container principal —
    apenas no overlay (backdrop). Ver settings.vue e AddExpenseModal.vue.
  -->
  <div class="relative">
    <!-- Fechado: exibe o valor selecionado ou placeholder -->
    <div
      v-if="!open"
      @click="openDropdown"
      class="input flex items-center justify-between cursor-pointer min-h-[38px] select-none"
      :class="modelValue ? '' : 'text-[var(--color-text-faint)]'"
    >
      <span class="truncate flex-1">{{ selectedLabel || placeholder || 'Selecionar...' }}</span>
      <div class="flex items-center gap-1 ml-2 flex-shrink-0">
        <button
          v-if="modelValue"
          @click.stop="clear"
          class="p-0.5 opacity-50 hover:opacity-100 transition-opacity"
        >
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <svg class="w-4 h-4 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </div>
    </div>

    <!-- Aberto: input de busca -->
    <input
      v-else
      ref="inputRef"
      v-model="search"
      @blur="onBlur"
      class="input"
      :placeholder="`Buscar${allowCreate ? ' ou criar novo' : ''}...`"
    />

    <!-- Dropdown: position absolute, não usa Teleport.
         Funciona porque o modal pai NÃO tem overflow no dialog wrapper. -->
    <div
      v-if="open"
      class="absolute left-0 right-0 z-50 mt-1 rounded-xl border overflow-hidden shadow-[var(--shadow-lg)]"
      style="
        background-color: var(--color-surface-2);
        border-color: var(--color-border-2);
        top: 100%;
      "
    >
      <ul class="max-h-48 overflow-y-auto py-1 scrollbar-accent">
        <li
          v-for="opt in filtered"
          :key="opt.id"
          @mousedown.prevent="select(opt.id)"
          class="flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors"
          :style="opt.id === modelValue
            ? 'background-color: var(--color-accent-dim); color: var(--color-accent);'
            : ''"
          @mouseenter="($event.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-surface-3)'"
          @mouseleave="($event.currentTarget as HTMLElement).style.backgroundColor = opt.id === modelValue ? 'var(--color-accent-dim)' : ''"
        >
          <span class="flex-1 text-sm" style="color: inherit;">{{ opt.label }}</span>
          <span v-if="opt.sublabel" class="text-xs" style="color: var(--color-text-faint);">{{ opt.sublabel }}</span>
          <svg v-if="opt.id === modelValue" class="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3" style="color: var(--color-accent);">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </li>
        <li
          v-if="filtered.length === 0 && !showCreate"
          class="px-3 py-3 text-sm text-center"
          style="color: var(--color-text-faint);"
        >
          Nenhum resultado
        </li>
      </ul>

      <div
        v-if="showCreate"
        @mousedown.prevent="createNew"
        class="flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors"
        style="border-top: 1px solid var(--color-border); color: var(--color-accent);"
        @mouseenter="($event.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-surface-3)'"
        @mouseleave="($event.currentTarget as HTMLElement).style.backgroundColor = ''"
      >
        <svg class="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
        </svg>
        <span class="text-sm">{{ createLabel || 'Criar' }} "<strong>{{ search }}</strong>"</span>
      </div>
    </div>
  </div>
</template>
