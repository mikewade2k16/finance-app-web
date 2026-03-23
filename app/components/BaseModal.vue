<script setup lang="ts">
const props = defineProps<{
  open: boolean
  title: string
  maxWidth?: string
}>()

const emit = defineEmits<{ close: []; confirm: [] }>()

function onKey(e: KeyboardEvent) {
  if (!props.open) return
  if (e.key === 'Escape') emit('close')
}

onMounted(() => document.addEventListener('keydown', onKey))
onUnmounted(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="modal-backdrop">
      <div class="modal-center" @click.self="emit('close')">
        <div class="modal-dialog" :style="maxWidth ? `max-width: ${maxWidth}` : 'max-width: 28rem'">
          <div class="modal-header">
            <h2 class="font-semibold text-lg s-text">{{ title }}</h2>
            <button @click="emit('close')" class="s-faint hover:s-text transition-colors" aria-label="Fechar modal">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div class="modal-body">
            <slot />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
