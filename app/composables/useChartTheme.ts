import { useThemeStore } from '~/stores/theme'

export function useChartTheme() {
  const themeStore = useThemeStore()

  function getCssVar(name: string): string {
    themeStore.current
    if (typeof document === 'undefined') return ''
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  }

  function withAlpha(color: string, alpha: number): string {
    if (!color) return ''

    if (color.startsWith('#')) {
      const hex = color.slice(1)
      const normalized = hex.length === 3
        ? hex.split('').map(char => char + char).join('')
        : hex

      const r = parseInt(normalized.slice(0, 2), 16)
      const g = parseInt(normalized.slice(2, 4), 16)
      const b = parseInt(normalized.slice(4, 6), 16)
      return `rgba(${r}, ${g}, ${b}, ${alpha})`
    }

    if (color.startsWith('rgba(')) {
      const values = color.slice(5, -1).split(',').map(value => value.trim())
      if (values.length >= 3) {
        return `rgba(${values[0]}, ${values[1]}, ${values[2]}, ${alpha})`
      }
      return color
    }

    if (color.startsWith('rgb(')) {
      return color.replace('rgb(', 'rgba(').replace(')', `, ${alpha})`)
    }

    return color
  }

  function getCssVarAlpha(name: string, alpha: number): string {
    return withAlpha(getCssVar(name), alpha)
  }

  return {
    getCssVar,
    withAlpha,
    getCssVarAlpha,
  }
}
