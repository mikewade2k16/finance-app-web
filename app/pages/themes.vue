<script setup lang="ts">
import {
  useThemeStore,
  PRESET_THEMES,
  DEFAULT_CUSTOM_COLORS,
  COLOR_VAR_MAP,
  type CustomThemeColors,
  type PresetThemeId,
} from '~/stores/theme'

const store = useThemeStore()

// ─── Paleta do tema ativo ─────────────────────────────────────────────────────

const palette = [
  { label: 'Background',  var: '--color-bg' },
  { label: 'Surface',     var: '--color-surface' },
  { label: 'Surface 2',   var: '--color-surface-2' },
  { label: 'Surface 3',   var: '--color-surface-3' },
  { label: 'Border',      var: '--color-border' },
  { label: 'Accent',      var: '--color-accent' },
  { label: 'Texto',       var: '--color-text' },
  { label: 'Muted',       var: '--color-text-muted' },
  { label: 'Cartoes',     var: '--color-cards' },
  { label: 'Fixos',       var: '--color-fixed' },
  { label: 'Emprestimos', var: '--color-loans' },
  { label: 'Gastos',      var: '--color-variable' },
  { label: 'Sucesso',     var: '--color-success' },
  { label: 'Perigo',      var: '--color-danger' },
]

function cssVar(name: string): string {
  if (typeof document === 'undefined') return '#000'
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

const tick = ref(0)
watch(() => store.current, () => { setTimeout(() => tick.value++, 300) })
const paletteValues = computed(() => {
  tick.value
  return palette.map(p => ({ ...p, value: cssVar(p.var) }))
})

// ─── Editor de tema customizado (slide panel) ────────────────────────────────

const editorOpen = ref(false)
const editingId = ref<string | null>(null) // null = criando novo
const editorName = ref('Meu tema')
const editorEmoji = ref('🎨')
const editorColors = reactive<CustomThemeColors>({ ...DEFAULT_CUSTOM_COLORS })
const themeBeforeEdit = ref<string>('dark') // para restaurar no cancelar

const colorGroups = [
  {
    label: 'Fundos',
    fields: [
      { key: 'bg' as const, label: 'Background' },
      { key: 'surface' as const, label: 'Surface' },
      { key: 'surface2' as const, label: 'Surface 2' },
      { key: 'surface3' as const, label: 'Surface 3' },
    ],
  },
  {
    label: 'Bordas e Texto',
    fields: [
      { key: 'border' as const, label: 'Borda' },
      { key: 'border2' as const, label: 'Borda 2' },
      { key: 'text' as const, label: 'Texto' },
      { key: 'text2' as const, label: 'Texto 2' },
      { key: 'textMuted' as const, label: 'Muted' },
      { key: 'textFaint' as const, label: 'Faint' },
    ],
  },
  {
    label: 'Accent',
    fields: [
      { key: 'accent' as const, label: 'Accent' },
      { key: 'accentHover' as const, label: 'Accent hover' },
    ],
  },
  {
    label: 'Categorias',
    fields: [
      { key: 'cards' as const, label: 'Cartoes' },
      { key: 'fixed' as const, label: 'Fixos' },
      { key: 'loans' as const, label: 'Emprestimos' },
      { key: 'variable' as const, label: 'Gastos' },
    ],
  },
  {
    label: 'Semantico',
    fields: [
      { key: 'success' as const, label: 'Sucesso' },
      { key: 'warning' as const, label: 'Aviso' },
      { key: 'danger' as const, label: 'Perigo' },
    ],
  },
]

const EMOJI_OPTIONS = ['🎨', '🌈', '🔥', '💎', '🌊', '🍊', '🌸', '🍀', '⭐', '🎯', '🦋', '🌙', '❄️', '🍒', '🐉', '💜']

/** Le as cores atuais do DOM (tema ativo, preset ou custom) */
function readCurrentColors(): CustomThemeColors {
  const colors = { ...DEFAULT_CUSTOM_COLORS }
  for (const [key, varName] of Object.entries(COLOR_VAR_MAP)) {
    const val = cssVar(varName)
    if (val) {
      (colors as any)[key] = val.startsWith('#') ? val : rgbToHex(val)
    }
  }
  return colors
}

function openEditor(customId?: string) {
  themeBeforeEdit.value = store.current
  if (customId) {
    const theme = store.customThemes.find(t => t.id === customId)
    if (!theme) return
    editingId.value = customId
    editorName.value = theme.name
    editorEmoji.value = theme.emoji
    Object.assign(editorColors, theme.colors)
  } else {
    editingId.value = null
    editorName.value = 'Meu tema'
    editorEmoji.value = '🎨'
    // Inicia com as cores do tema ativo (nao reseta para default)
    Object.assign(editorColors, readCurrentColors())
  }
  editorOpen.value = true
  // Aplica preview imediato
  nextTick(() => store.previewColors(editorColors))
}

function closeEditor() {
  editorOpen.value = false
  store.cancelPreview()
}

function saveEditor() {
  const colors = { ...editorColors }
  if (editingId.value) {
    store.updateCustomTheme(editingId.value, {
      name: editorName.value,
      emoji: editorEmoji.value,
      colors,
    })
    store.set(editingId.value)
  } else {
    const id = store.addCustomTheme(editorName.value, editorEmoji.value, colors)
    store.set(id)
  }
  editorOpen.value = false
}

function deleteEditingTheme() {
  if (editingId.value) {
    store.removeCustomTheme(editingId.value)
    editorOpen.value = false
  }
}

function loadPresetColors(presetId: PresetThemeId) {
  // Aplica o preset temporariamente para ler os CSS vars
  const html = document.documentElement
  const prevStyle = html.getAttribute('style') || ''
  html.removeAttribute('style')
  html.setAttribute('data-theme', presetId)

  nextTick(() => {
    for (const [key, varName] of Object.entries(COLOR_VAR_MAP)) {
      const val = cssVar(varName)
      if (val) {
        (editorColors as any)[key] = val.startsWith('#') ? val : rgbToHex(val)
      }
    }
    // Volta para preview do editor
    html.setAttribute('data-theme', 'custom')
    if (prevStyle) html.setAttribute('style', prevStyle)
    store.previewColors(editorColors)
  })
}

function loadCustomColors(customId: string) {
  const theme = store.customThemes.find(t => t.id === customId)
  if (!theme) return
  Object.assign(editorColors, theme.colors)
  store.previewColors(editorColors)
}

function rgbToHex(rgb: string): string {
  const match = rgb.match(/\d+/g)
  if (!match || match.length < 3) return '#888888'
  return '#' + match.slice(0, 3).map(n => parseInt(n).toString(16).padStart(2, '0')).join('')
}

// Preview em tempo real quando qualquer cor muda
watch(editorColors, () => {
  if (editorOpen.value) {
    store.previewColors(editorColors)
  }
}, { deep: true })

// Fechar com ESC
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && editorOpen.value) closeEditor()
}
onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="space-y-8">
    <!-- Header -->
    <div>
      <h1 class="text-2xl font-bold s-text">Temas</h1>
      <p class="s-muted text-sm mt-1">Escolha ou crie a aparencia do app</p>
    </div>

    <!-- Temas preset -->
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      <button
        v-for="theme in PRESET_THEMES" :key="theme.id"
        @click="store.set(theme.id)"
        class="relative flex flex-col items-start gap-3 p-4 rounded-xl border text-left transition-all hover:scale-[1.02]"
        :style="store.current === theme.id
          ? 'border-color: var(--color-accent); background-color: var(--color-accent-dim);'
          : 'border-color: var(--color-border); background-color: var(--color-surface);'"
      >
        <div v-if="store.current === theme.id"
          class="absolute top-2.5 right-2.5 w-2 h-2 rounded-full"
          style="background-color: var(--color-accent);"
        />
        <span class="text-3xl">{{ theme.emoji }}</span>
        <div>
          <div class="font-semibold text-sm s-text">{{ theme.label }}</div>
          <div class="text-xs s-faint mt-0.5 leading-snug">{{ theme.description }}</div>
        </div>
        <div class="flex gap-1 mt-auto">
          <div v-for="color in theme.preview" :key="color"
            class="w-4 h-4 rounded-full"
            :style="`background-color: ${color}; outline: 1px solid rgba(128,128,128,0.25);`"
          />
        </div>
      </button>
    </div>

    <!-- Temas customizados -->
    <div>
      <div class="flex items-center justify-between mb-3">
        <h2 class="font-semibold s-text">Temas personalizados</h2>
        <button @click="openEditor()" class="btn-primary text-xs px-3 py-1.5">+ Novo tema</button>
      </div>

      <div v-if="store.customThemes.length === 0"
        class="rounded-xl border-2 border-dashed p-8 text-center"
        style="border-color: var(--color-border); background-color: var(--color-surface);"
      >
        <div class="text-3xl mb-2">🎨</div>
        <p class="text-sm s-muted">Nenhum tema customizado ainda.</p>
        <p class="text-xs s-faint mt-1">Clique em "+ Novo tema" para criar o seu.</p>
      </div>

      <div v-else class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div
          v-for="ct in store.customThemes" :key="ct.id"
          class="relative flex flex-col items-start gap-3 p-4 rounded-xl border text-left transition-all"
          :style="store.current === ct.id
            ? 'border-color: var(--color-accent); background-color: var(--color-accent-dim);'
            : 'border-color: var(--color-border); background-color: var(--color-surface);'"
        >
          <div v-if="store.current === ct.id"
            class="absolute top-2.5 right-2.5 w-2 h-2 rounded-full"
            style="background-color: var(--color-accent);"
          />
          <span class="text-3xl">{{ ct.emoji }}</span>
          <div class="min-w-0 w-full">
            <div class="font-semibold text-sm s-text truncate">{{ ct.name }}</div>
            <div class="text-xs s-faint mt-0.5">Personalizado</div>
          </div>
          <div class="flex gap-1 mt-auto">
            <div v-for="c in [ct.colors.bg, ct.colors.accent, ct.colors.cards, ct.colors.fixed]" :key="c"
              class="w-4 h-4 rounded-full"
              :style="`background-color: ${c}; outline: 1px solid rgba(128,128,128,0.25);`"
            />
          </div>
          <div class="flex gap-1.5 w-full mt-1">
            <button @click="store.set(ct.id)" class="btn-ghost text-xs px-2 py-1 flex-1">Usar</button>
            <button @click="openEditor(ct.id)" class="btn-ghost text-xs px-2 py-1 flex-1">Editar</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Paleta do tema ativo -->
    <div class="card">
      <h2 class="font-semibold s-text mb-4">Paleta atual — {{ store.currentInfo.emoji }} {{ store.currentInfo.label }}</h2>
      <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <div v-for="token in paletteValues" :key="token.var" class="flex flex-col gap-1.5">
          <div
            class="h-10 rounded-lg border"
            :style="`background-color: var(${token.var}); border-color: var(--color-border-2);`"
          />
          <div class="text-xs s-text font-medium leading-tight">{{ token.label }}</div>
          <div class="text-xs s-faint font-mono truncate">{{ token.value || token.var }}</div>
        </div>
      </div>
    </div>

    <!-- Preview de componentes -->
    <div class="card space-y-5">
      <h2 class="font-semibold s-text">Preview de componentes</h2>
      <div class="flex flex-wrap gap-3 items-center">
        <button class="btn-primary">Botao primario</button>
        <button class="btn-ghost">Botao ghost</button>
        <button class="btn-danger">Botao danger</button>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="label">Input normal</label>
          <input class="input" placeholder="Digite algo..." />
        </div>
        <div>
          <label class="label">Input com foco</label>
          <input class="input" value="Com conteudo" />
        </div>
      </div>
      <div class="space-y-1.5">
        <div
          v-for="cat in ['cards','fixed','loans','variable']" :key="cat"
          class="flex items-center gap-3 px-3 py-2.5 rounded-lg border"
          :style="`background-color: var(--color-surface); border-color: color-mix(in srgb, var(--color-${cat}) 25%, var(--color-border));`"
        >
          <div class="w-5 h-5 rounded-full border-2 flex-shrink-0"
            :style="`border-color: var(--color-${cat});`" />
          <span class="text-sm font-medium s-text flex-1">Exemplo de {{ cat }}</span>
          <span class="font-mono text-sm font-bold" :style="`color: var(--color-${cat});`">R$ 490,00</span>
        </div>
      </div>
    </div>

    <!-- ─── Slide Panel do Editor ──────────────────────────────────────────── -->
    <Teleport to="body">
      <Transition name="slide">
        <div v-if="editorOpen" class="editor-backdrop" @click.self="closeEditor">
          <div class="editor-panel">
            <!-- Header do editor -->
            <div class="editor-header">
              <h3 class="font-bold s-text text-base">
                {{ editingId ? 'Editar tema' : 'Novo tema' }}
              </h3>
              <button @click="closeEditor" class="btn-ghost p-1.5">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <!-- Conteudo scrollavel -->
            <div class="editor-body">
              <!-- Nome e emoji -->
              <div class="space-y-3 mb-5">
                <div>
                  <label class="label">Nome do tema</label>
                  <input v-model="editorName" class="input" placeholder="Meu tema escuro" />
                </div>
                <div>
                  <label class="label mb-1.5">Icone</label>
                  <div class="flex flex-wrap gap-1.5">
                    <button
                      v-for="e in EMOJI_OPTIONS" :key="e"
                      @click="editorEmoji = e"
                      class="w-8 h-8 rounded-lg flex items-center justify-center text-lg transition-all"
                      :style="editorEmoji === e
                        ? 'background-color: var(--color-accent-dim); outline: 2px solid var(--color-accent);'
                        : 'background-color: var(--color-surface-2);'"
                    >{{ e }}</button>
                  </div>
                </div>
              </div>

              <!-- Carregar cores de base (preset ou custom) -->
              <div class="mb-5">
                <p class="text-xs s-muted mb-2">Usar como base:</p>
                <div class="flex flex-wrap gap-1.5">
                  <button
                    v-for="t in PRESET_THEMES" :key="t.id"
                    class="px-2 py-1 rounded-lg text-xs font-medium border transition-colors"
                    style="border-color: var(--color-border); background-color: var(--color-surface-2);"
                    @click="loadPresetColors(t.id)"
                  >{{ t.emoji }} {{ t.label }}</button>
                  <button
                    v-for="ct in store.customThemes.filter(t => t.id !== editingId)" :key="ct.id"
                    class="px-2 py-1 rounded-lg text-xs font-medium border transition-colors"
                    style="border-color: var(--color-border); background-color: var(--color-surface-2);"
                    @click="loadCustomColors(ct.id)"
                  >{{ ct.emoji }} {{ ct.name }}</button>
                </div>
              </div>

              <!-- Grupos de cores -->
              <div v-for="group in colorGroups" :key="group.label" class="mb-4">
                <p class="text-xs font-semibold s-muted uppercase tracking-wide mb-2">{{ group.label }}</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <ColorInput
                    v-for="field in group.fields" :key="field.key"
                    v-model="editorColors[field.key]"
                    :label="field.label"
                  />
                </div>
              </div>
            </div>

            <!-- Footer fixo -->
            <div class="editor-footer">
              <button v-if="editingId" @click="deleteEditingTheme" class="btn-danger text-xs px-3 py-1.5">
                Excluir
              </button>
              <div class="flex-1" />
              <button @click="closeEditor" class="btn-ghost text-xs px-3 py-1.5">Cancelar</button>
              <button @click="saveEditor" class="btn-primary text-xs px-4 py-1.5">Salvar</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
/* ─── Slide panel ──────────────────────────────────────────────────────────── */
.editor-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  justify-content: flex-end;
  background-color: rgba(0, 0, 0, 0.3);
}

.editor-panel {
  width: 100%;
  max-width: 360px;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: var(--color-surface);
  border-left: 1px solid var(--color-border);
  box-shadow: var(--shadow-lg);
}

.editor-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--color-border);
}

.editor-body {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
}

.editor-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--color-border);
}

/* ─── Transicao slide ──────────────────────────────────────────────────────── */
.slide-enter-active,
.slide-leave-active {
  transition: all 0.3s ease;
}
.slide-enter-active .editor-panel,
.slide-leave-active .editor-panel {
  transition: transform 0.3s ease;
}
.slide-enter-from {
  opacity: 0;
}
.slide-enter-from .editor-panel {
  transform: translateX(100%);
}
.slide-leave-to {
  opacity: 0;
}
.slide-leave-to .editor-panel {
  transform: translateX(100%);
}
</style>
