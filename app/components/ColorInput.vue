<script setup lang="ts">
const props = defineProps<{
  modelValue: string
  label?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const open = ref(false)
const wrapperRef = ref<HTMLElement>()
const areaRef = ref<HTMLElement>()
const hueRef = ref<HTMLElement>()
const draggingArea = ref(false)
const draggingHue = ref(false)

// Estado interno HSV
const hsv = reactive({ h: 0, s: 0, v: 100 })
const hexInput = ref(props.modelValue)
const originalColor = ref(props.modelValue) // cor antes de abrir (para reset)

// ─── Conversoes ──────────────────────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return [r, g, b]
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => Math.round(x).toString(16).padStart(2, '0')).join('')
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  const s = max === 0 ? 0 : d / max
  const v = max
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6
    else if (max === g) h = ((b - r) / d + 2) / 6
    else h = ((r - g) / d + 4) / 6
  }
  return { h: h * 360, s: s * 100, v: v * 100 }
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  h /= 360; s /= 100; v /= 100
  let r = 0, g = 0, b = 0
  const i = Math.floor(h * 6)
  const f = h * 6 - i
  const p = v * (1 - s)
  const q = v * (1 - f * s)
  const t = v * (1 - (1 - f) * s)
  switch (i % 6) {
    case 0: r = v; g = t; b = p; break
    case 1: r = q; g = v; b = p; break
    case 2: r = p; g = v; b = t; break
    case 3: r = p; g = q; b = v; break
    case 4: r = t; g = p; b = v; break
    case 5: r = v; g = p; b = q; break
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)]
}

// ─── Sync ────────────────────────────────────────────────────────────────────

function setFromHex(hex: string) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return
  const [r, g, b] = hexToRgb(hex)
  const result = rgbToHsv(r, g, b)
  hsv.h = result.h
  hsv.s = result.s
  hsv.v = result.v
  hexInput.value = hex
}

function emitColor() {
  const [r, g, b] = hsvToRgb(hsv.h, hsv.s, hsv.v)
  const hex = rgbToHex(r, g, b)
  hexInput.value = hex
  emit('update:modelValue', hex)
}

// Inicializa do prop
setFromHex(props.modelValue)

watch(() => props.modelValue, (v) => {
  if (v !== hexInput.value) setFromHex(v)
})

// ─── Area de cor (saturation x brightness) ───────────────────────────────────

function onAreaPointer(e: PointerEvent) {
  if (!areaRef.value) return
  const rect = areaRef.value.getBoundingClientRect()
  hsv.s = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
  hsv.v = Math.max(0, Math.min(100, (1 - (e.clientY - rect.top) / rect.height) * 100))
  emitColor()
}

function startAreaDrag(e: PointerEvent) {
  draggingArea.value = true
  onAreaPointer(e)
  areaRef.value?.setPointerCapture(e.pointerId)
}

function onAreaMove(e: PointerEvent) {
  if (draggingArea.value) onAreaPointer(e)
}

function stopAreaDrag() {
  draggingArea.value = false
}

// ─── Hue slider ──────────────────────────────────────────────────────────────

function onHuePointer(e: PointerEvent) {
  if (!hueRef.value) return
  const rect = hueRef.value.getBoundingClientRect()
  hsv.h = Math.max(0, Math.min(360, ((e.clientX - rect.left) / rect.width) * 360))
  emitColor()
}

function startHueDrag(e: PointerEvent) {
  draggingHue.value = true
  onHuePointer(e)
  hueRef.value?.setPointerCapture(e.pointerId)
}

function onHueMove(e: PointerEvent) {
  if (draggingHue.value) onHuePointer(e)
}

function stopHueDrag() {
  draggingHue.value = false
}

// ─── Hex input ───────────────────────────────────────────────────────────────

function onHexChange(e: Event) {
  let val = (e.target as HTMLInputElement).value.trim()
  if (val && !val.startsWith('#')) val = '#' + val
  hexInput.value = val
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val)) {
    if (val.length === 4) {
      val = '#' + val[1] + val[1] + val[2] + val[2] + val[3] + val[3]
    }
    setFromHex(val)
    emit('update:modelValue', val)
  }
}

// ─── Abrir / Reset ───────────────────────────────────────────────────────────

function openPicker() {
  originalColor.value = props.modelValue
  open.value = !open.value
}

function resetColor() {
  setFromHex(originalColor.value)
  emit('update:modelValue', originalColor.value)
}

// ─── Picker nativo (auxiliar) ────────────────────────────────────────────────

function onNativePickerInput(e: Event) {
  const val = (e.target as HTMLInputElement).value
  setFromHex(val)
  emit('update:modelValue', val)
}

// ─── Computeds de estilo ─────────────────────────────────────────────────────

const areaHueColor = computed(() => {
  const [r, g, b] = hsvToRgb(hsv.h, 100, 100)
  return rgbToHex(r, g, b)
})

const thumbStyle = computed(() => ({
  left: `${hsv.s}%`,
  top: `${100 - hsv.v}%`,
}))

const hueThumbStyle = computed(() => ({
  left: `${(hsv.h / 360) * 100}%`,
}))

// ─── Click fora fecha ────────────────────────────────────────────────────────

function onClickOutside(e: MouseEvent) {
  if (wrapperRef.value && !wrapperRef.value.contains(e.target as Node)) {
    open.value = false
  }
}

onMounted(() => document.addEventListener('pointerdown', onClickOutside))
onUnmounted(() => document.removeEventListener('pointerdown', onClickOutside))
</script>

<template>
  <div class="ci" ref="wrapperRef">
    <!-- Trigger: swatch + label + hex -->
    <button class="ci-trigger" @click.stop="openPicker()" type="button">
      <div class="ci-swatch" :style="{ backgroundColor: modelValue }" />
      <span v-if="label" class="ci-label">{{ label }}</span>
      <span class="ci-hex-preview">{{ modelValue }}</span>
    </button>

    <!-- Popover do picker customizado -->
    <Transition name="ci-pop">
      <div v-if="open" class="ci-popover" @pointerdown.stop>
        <!-- Area de cor (saturacao x brilho) -->
        <div
          ref="areaRef"
          class="ci-area"
          :style="{ backgroundColor: areaHueColor }"
          @pointerdown.prevent="startAreaDrag"
          @pointermove="onAreaMove"
          @pointerup="stopAreaDrag"
        >
          <div class="ci-area-white" />
          <div class="ci-area-black" />
          <div class="ci-area-thumb" :style="thumbStyle" />
        </div>

        <!-- Slider de hue -->
        <div
          ref="hueRef"
          class="ci-hue"
          @pointerdown.prevent="startHueDrag"
          @pointermove="onHueMove"
          @pointerup="stopHueDrag"
        >
          <div class="ci-hue-thumb" :style="hueThumbStyle" />
        </div>

        <!-- Hex + picker nativo + reset -->
        <div class="ci-bottom">
          <div class="ci-preview" :style="{ backgroundColor: hexInput }" />
          <div class="ci-hex-group">
            <span class="ci-hex-label">HEX</span>
            <input
              type="text"
              :value="hexInput"
              @input="onHexChange"
              maxlength="7"
              spellcheck="false"
              class="ci-hex-input"
              placeholder="#000000"
            />
          </div>
          <!-- Picker nativo do sistema -->
          <label class="ci-native-wrap" title="Abrir seletor do sistema">
            <input
              type="color"
              :value="modelValue"
              @input="onNativePickerInput"
              class="ci-native-input"
            />
            <svg class="ci-native-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
            </svg>
          </label>
          <!-- Reset -->
          <button
            class="ci-reset"
            type="button"
            title="Voltar cor original"
            :disabled="modelValue === originalColor"
            @click="resetColor"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" />
            </svg>
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.ci {
  position: relative;
}

/* ─── Trigger ─────────────────────────────────────────────────────────────── */
.ci-trigger {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.375rem 0.5rem;
  border-radius: var(--radius-sm, 8px);
  background-color: var(--color-surface-2);
  border: none;
  cursor: pointer;
  transition: background-color 0.15s;
  text-align: left;
}
.ci-trigger:hover {
  background-color: var(--color-surface-3);
}

.ci-swatch {
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 0.375rem;
  border: 2px solid var(--color-border-2);
  flex-shrink: 0;
}

.ci-label {
  font-size: 0.6875rem;
  font-weight: 500;
  color: var(--color-text-muted);
  white-space: nowrap;
  flex: 1;
}

.ci-hex-preview {
  font-family: 'Courier New', monospace;
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--color-text-faint);
  flex-shrink: 0;
}

/* ─── Popover ─────────────────────────────────────────────────────────────── */
.ci-popover {
  position: absolute;
  z-index: 100;
  top: calc(100% + 6px);
  left: 0;
  width: 240px;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border-2);
  border-radius: 0.75rem;
  box-shadow: var(--shadow-lg);
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

/* ─── Area de cor ─────────────────────────────────────────────────────────── */
.ci-area {
  position: relative;
  width: 100%;
  height: 150px;
  border-radius: 0.5rem;
  cursor: crosshair;
  overflow: hidden;
  touch-action: none;
}
.ci-area-white {
  position: absolute;
  inset: 0;
  background: linear-gradient(to right, #fff, transparent);
}
.ci-area-black {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, #000, transparent);
}
.ci-area-thumb {
  position: absolute;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2.5px solid #fff;
  box-shadow: 0 0 0 1px rgba(0,0,0,0.3), 0 2px 4px rgba(0,0,0,0.3);
  transform: translate(-50%, -50%);
  pointer-events: none;
}

/* ─── Hue slider ──────────────────────────────────────────────────────────── */
.ci-hue {
  position: relative;
  width: 100%;
  height: 14px;
  border-radius: 7px;
  background: linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%);
  cursor: pointer;
  touch-action: none;
}
.ci-hue-thumb {
  position: absolute;
  top: 50%;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2.5px solid #fff;
  box-shadow: 0 0 0 1px rgba(0,0,0,0.25), 0 1px 3px rgba(0,0,0,0.3);
  transform: translate(-50%, -50%);
  pointer-events: none;
  background: transparent;
}

/* ─── Hex input ───────────────────────────────────────────────────────────── */
.ci-bottom {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.ci-preview {
  width: 2rem;
  height: 2rem;
  border-radius: 0.375rem;
  border: 2px solid var(--color-border-2);
  flex-shrink: 0;
}

.ci-hex-group {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  flex: 1;
}

.ci-hex-label {
  font-size: 0.5625rem;
  font-weight: 600;
  color: var(--color-text-faint);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.ci-hex-input {
  font-family: 'Courier New', monospace;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text);
  background-color: var(--color-surface-2);
  border: 1.5px solid var(--color-border-2);
  border-radius: 0.375rem;
  padding: 0.3rem 0.5rem;
  outline: none;
  width: 100%;
  transition: border-color 0.15s;
}
.ci-hex-input:focus {
  border-color: var(--color-accent);
}
.ci-hex-input::placeholder {
  color: var(--color-text-faint);
  font-weight: 400;
}

/* ─── Picker nativo + reset ───────────────────────────────────────────────── */
.ci-native-wrap {
  position: relative;
  width: 2rem;
  height: 2rem;
  flex-shrink: 0;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.375rem;
  background-color: var(--color-surface-2);
  transition: background-color 0.15s;
}
.ci-native-wrap:hover {
  background-color: var(--color-surface-3);
}
.ci-native-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
  border: none;
  padding: 0;
}
.ci-native-icon {
  width: 1rem;
  height: 1rem;
  color: var(--color-text-muted);
  pointer-events: none;
}

.ci-reset {
  width: 2rem;
  height: 2rem;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.375rem;
  background-color: var(--color-surface-2);
  border: none;
  cursor: pointer;
  transition: background-color 0.15s, opacity 0.15s;
}
.ci-reset:hover:not(:disabled) {
  background-color: var(--color-surface-3);
}
.ci-reset:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
.ci-reset svg {
  width: 0.875rem;
  height: 0.875rem;
  color: var(--color-text-muted);
}

/* ─── Transicao do popover ────────────────────────────────────────────────── */
.ci-pop-enter-active,
.ci-pop-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.ci-pop-enter-from,
.ci-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
