import { create } from 'zustand'

export type Theme = 'dark' | 'light'

const root = document.documentElement

const current = (): Theme => (root.dataset.theme === 'light' ? 'light' : 'dark')

const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {}
}

export const useTheme = create<{ theme: Theme; setTheme: (theme: Theme) => void }>(() => ({
  theme: current(),
  setTheme: (theme) => {
    root.dataset.theme = theme
    save('theme', theme)
  },
}))

export type BackgroundEffects = {
  waves: boolean
  wavesLevel: number
  snow: boolean
  snowLevel: number
}

export const LEVEL = { min: 0, max: 200, step: 10, normal: 100 } as const

const level = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(LEVEL.max, Math.max(LEVEL.min, value))
    : LEVEL.normal

const savedEffects = (): BackgroundEffects => {
  try {
    const saved = JSON.parse(localStorage.getItem('background') ?? '{}') ?? {}
    return {
      waves: saved.waves !== false,
      wavesLevel: level(saved.wavesLevel),
      snow: saved.snow !== false,
      snowLevel: level(saved.snowLevel),
    }
  } catch {
    return { waves: true, wavesLevel: LEVEL.normal, snow: true, snowLevel: LEVEL.normal }
  }
}

export const useBackgroundEffects = create<
  BackgroundEffects & { setEffects: (next: Partial<BackgroundEffects>) => void }
>((set, get) => ({
  ...savedEffects(),
  setEffects: (next) => {
    set(next)
    const { waves, wavesLevel, snow, snowLevel } = get()
    save('background', JSON.stringify({ waves, wavesLevel, snow, snowLevel }))
  },
}))

new MutationObserver(() => useTheme.setState({ theme: current() })).observe(root, {
  attributes: true,
  attributeFilter: ['data-theme'],
})
