import { defineStore } from 'pinia'

// ─── Tipos ────────────────────────────────────────────────────────────────────

export type PresetThemeId = 'dark' | 'light' | 'retro' | 'matrix' | 'cyberpunk'

export interface PresetTheme {
  id: PresetThemeId
  label: string
  emoji: string
  description: string
  preview: [string, string, string, string]
}

export interface CustomThemeColors {
  bg: string
  surface: string
  surface2: string
  surface3: string
  border: string
  border2: string
  text: string
  text2: string
  textMuted: string
  textFaint: string
  accent: string
  accentHover: string
  cards: string
  fixed: string
  loans: string
  variable: string
  success: string
  warning: string
  danger: string
}

export interface CustomTheme {
  id: string        // "custom_xxxx" gerado
  name: string
  emoji: string
  colors: CustomThemeColors
}

// ─── Presets ──────────────────────────────────────────────────────────────────

export const PRESET_THEMES: PresetTheme[] = [
  {
    id: 'dark',
    label: 'Dark',
    emoji: '🌑',
    description: 'Escuro premium, elegante e confortavel',
    preview: ['#0D1117', '#4F8CFF', '#a855f7', '#22c55e'],
  },
  {
    id: 'light',
    label: 'Light',
    emoji: '☀️',
    description: 'Claro, limpo e profissional',
    preview: ['#F8FAFC', '#2563EB', '#7C3AED', '#16a34a'],
  },
  {
    id: 'retro',
    label: 'Retro',
    emoji: '📜',
    description: 'Vintage quente, papel envelhecido e tons terrosos',
    preview: ['#F5E9D3', '#B56A3C', '#8A5A44', '#4A7A3B'],
  },
  {
    id: 'matrix',
    label: 'Matrix',
    emoji: '📟',
    description: 'Terminal verde monocromatico estilo CRT',
    preview: ['#030800', '#00ff41', '#00cfff', '#ffaa00'],
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk',
    emoji: '⚡',
    description: 'Neon pulsante, bordas animadas e vibes 2077',
    preview: ['#09090F', '#FF2BD6', '#00E5FF', '#00FFA3'],
  },
]

export const DEFAULT_CUSTOM_COLORS: CustomThemeColors = {
  bg: '#0D1117',
  surface: '#161B22',
  surface2: '#1F2630',
  surface3: '#2D3748',
  border: '#21262D',
  border2: '#30363D',
  text: '#F0F6FC',
  text2: '#C9D1D9',
  textMuted: '#8B949E',
  textFaint: '#484F58',
  accent: '#4F8CFF',
  accentHover: '#7FB3FF',
  cards: '#3b82f6',
  fixed: '#a855f7',
  loans: '#f97316',
  variable: '#22c55e',
  success: '#22c55e',
  warning: '#eab308',
  danger: '#ef4444',
}

// Mapeamento CSS var -> chave da cor
export const COLOR_VAR_MAP: Record<keyof CustomThemeColors, string> = {
  bg: '--color-bg', surface: '--color-surface', surface2: '--color-surface-2',
  surface3: '--color-surface-3', border: '--color-border', border2: '--color-border-2',
  text: '--color-text', text2: '--color-text-2', textMuted: '--color-text-muted',
  textFaint: '--color-text-faint', accent: '--color-accent', accentHover: '--color-accent-hover',
  cards: '--color-cards', fixed: '--color-fixed', loans: '--color-loans',
  variable: '--color-variable', success: '--color-success', warning: '--color-warning',
  danger: '--color-danger',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STORAGE_KEY = 'finance_theme'
const STORAGE_KEY_CUSTOM_THEMES = 'finance_custom_themes'

function generateId(): string {
  return 'custom_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

export function hexToRgba(hex: string, alpha: number): string {
  if (!hex || !hex.startsWith('#') || hex.length < 7) return `rgba(128,128,128,${alpha})`
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function applyColorsToHtml(colors: CustomThemeColors) {
  const html = document.documentElement
  const c = colors
  const vars: Record<string, string> = {
    '--color-bg': c.bg,
    '--color-surface': c.surface,
    '--color-surface-2': c.surface2,
    '--color-surface-3': c.surface3,
    '--color-overlay': hexToRgba(c.bg, 0.75),
    '--color-border': c.border,
    '--color-border-2': c.border2,
    '--color-text': c.text,
    '--color-text-2': c.text2,
    '--color-text-muted': c.textMuted,
    '--color-text-faint': c.textFaint,
    '--color-accent': c.accent,
    '--color-accent-hover': c.accentHover,
    '--color-accent-dim': hexToRgba(c.accent, 0.12),
    '--color-accent-glow': hexToRgba(c.accent, 0.3),
    '--color-cards': c.cards,
    '--color-fixed': c.fixed,
    '--color-loans': c.loans,
    '--color-variable': c.variable,
    '--color-success': c.success,
    '--color-warning': c.warning,
    '--color-danger': c.danger,
    '--scrollbar-track': c.surface,
    '--scrollbar-thumb': c.surface3,
    '--scrollbar-thumb-hover': c.textMuted,
    '--shadow-sm': `0 1px 3px ${hexToRgba(c.bg, 0.5)}`,
    '--shadow-md': `0 4px 16px ${hexToRgba(c.bg, 0.6)}`,
    '--shadow-lg': `0 8px 32px ${hexToRgba(c.bg, 0.7)}`,
    '--shadow-glow': `0 0 20px ${hexToRgba(c.accent, 0.3)}`,
  }
  for (const [k, v] of Object.entries(vars)) {
    html.style.setProperty(k, v)
  }
}

function clearInlineStyles() {
  document.documentElement.removeAttribute('style')
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useThemeStore = defineStore('theme', {
  state: () => ({
    current: 'dark' as string, // pode ser PresetThemeId ou customTheme.id
    customThemes: [] as CustomTheme[],
  }),

  getters: {
    isCustom: (state) => state.current.startsWith('custom_'),

    activeCustomTheme: (state): CustomTheme | null => {
      if (!state.current.startsWith('custom_')) return null
      return state.customThemes.find(t => t.id === state.current) || null
    },

    /** Info unificada do tema ativo (para ThemeSwitcher e afins) */
    currentInfo(): { emoji: string; label: string } {
      if (this.activeCustomTheme) {
        return { emoji: this.activeCustomTheme.emoji, label: this.activeCustomTheme.name }
      }
      const preset = PRESET_THEMES.find(t => t.id === this.current)
      return preset ? { emoji: preset.emoji, label: preset.label } : { emoji: '🌑', label: 'Dark' }
    },
  },

  actions: {
    load() {
      if (typeof localStorage === 'undefined') return
      // Carregar temas customizados
      const themesRaw = localStorage.getItem(STORAGE_KEY_CUSTOM_THEMES)
      if (themesRaw) {
        try { this.customThemes = JSON.parse(themesRaw) } catch {}
      }
      // Migrar formato antigo (finance_theme_custom -> customThemes)
      const oldCustom = localStorage.getItem('finance_theme_custom')
      if (oldCustom && this.customThemes.length === 0) {
        try {
          const colors = { ...DEFAULT_CUSTOM_COLORS, ...JSON.parse(oldCustom) }
          this.customThemes.push({ id: generateId(), name: 'Meu tema', emoji: '🎨', colors })
          this.saveCustomThemes()
          localStorage.removeItem('finance_theme_custom')
        } catch {}
      }
      // Carregar tema ativo
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const isPreset = PRESET_THEMES.find(t => t.id === saved)
        const isCustom = this.customThemes.find(t => t.id === saved)
        // Migrar 'custom' antigo para o primeiro tema custom
        if (saved === 'custom' && !isCustom && this.customThemes.length > 0) {
          this.current = this.customThemes[0]!.id
        } else if (isPreset || isCustom) {
          this.current = saved
        }
      }
      this.apply()
    },

    set(themeId: string) {
      this.current = themeId
      this.apply()
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, themeId)
      }
    },

    // ── CRUD temas customizados ────────────────────────────────────────────

    addCustomTheme(name: string, emoji: string, colors: CustomThemeColors): string {
      const id = generateId()
      this.customThemes.push({ id, name, emoji, colors: { ...colors } })
      this.saveCustomThemes()
      return id
    },

    updateCustomTheme(id: string, updates: Partial<Pick<CustomTheme, 'name' | 'emoji' | 'colors'>>) {
      const theme = this.customThemes.find(t => t.id === id)
      if (!theme) return
      if (updates.name !== undefined) theme.name = updates.name
      if (updates.emoji !== undefined) theme.emoji = updates.emoji
      if (updates.colors) theme.colors = { ...updates.colors }
      this.saveCustomThemes()
      if (this.current === id) this.apply()
    },

    removeCustomTheme(id: string) {
      this.customThemes = this.customThemes.filter(t => t.id !== id)
      this.saveCustomThemes()
      if (this.current === id) this.set('dark')
    },

    saveCustomThemes() {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY_CUSTOM_THEMES, JSON.stringify(this.customThemes))
      }
    },

    // ── Preview (aplica cores temporariamente sem salvar) ──────────────────

    previewColors(colors: CustomThemeColors) {
      if (typeof document === 'undefined') return
      document.documentElement.setAttribute('data-theme', 'custom')
      applyColorsToHtml(colors)
    },

    cancelPreview() {
      this.apply() // volta para o tema real
    },

    // ── Aplicar tema ──────────────────────────────────────────────────────

    apply() {
      if (typeof document === 'undefined') return
      const html = document.documentElement
      html.classList.add('theme-transition')

      const customTheme = this.customThemes.find(t => t.id === this.current)
      if (customTheme) {
        html.setAttribute('data-theme', 'custom')
        applyColorsToHtml(customTheme.colors)
      } else {
        clearInlineStyles()
        html.setAttribute('data-theme', this.current)
      }

      setTimeout(() => html.classList.remove('theme-transition'), 400)
    },
  },
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useThemeStore, import.meta.hot))
}
