import { create } from 'zustand'
import { readStored, writeStored } from '@/lib/app/storage'

export type Theme = 'dark' | 'light'

const root = document.documentElement

const current = (): Theme => (root.dataset.theme === 'light' ? 'light' : 'dark')

export type ThemeMode = Theme | 'system'

const light = globalThis.matchMedia?.('(prefers-color-scheme: light)')

const savedMode = (): ThemeMode => {
  const saved = readStored('theme')
  return saved === 'dark' || saved === 'light' ? saved : 'system'
}

export const useTheme = create<{
  theme: Theme
  mode: ThemeMode
  setTheme: (mode: ThemeMode) => void
}>((set) => ({
  theme: current(),
  mode: savedMode(),
  setTheme: (mode) => {
    root.dataset.theme = mode === 'system' ? (light?.matches ? 'light' : 'dark') : mode
    writeStored('theme', mode === 'system' ? null : mode)
    set({ mode })
  },
}))

light?.addEventListener('change', () => {
  if (useTheme.getState().mode === 'system') useTheme.getState().setTheme('system')
})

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
    const saved = JSON.parse(readStored('background') ?? '{}') ?? {}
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
    writeStored('background', JSON.stringify({ waves, wavesLevel, snow, snowLevel }))
  },
}))

new MutationObserver(() => useTheme.setState({ theme: current() })).observe(root, {
  attributes: true,
  attributeFilter: ['data-theme'],
})

export type TextSize = 'normal' | 'large' | 'larger'
export type Access = {
  still: boolean
  size: TextSize
  contrast: boolean
  safe: boolean
}

const NO_ACCESS: Access = {
  still: false,
  size: 'normal',
  contrast: false,
  safe: false,
}

const savedAccess = (): Access => {
  try {
    const saved = JSON.parse(readStored('access') ?? '{}') ?? {}
    return {
      still: saved.still === true,
      size: saved.size === 'large' || saved.size === 'larger' ? saved.size : 'normal',
      contrast: saved.contrast === true,
      safe: saved.safe === true,
    }
  } catch {
    return NO_ACCESS
  }
}

// index.html sets these attributes before the first paint; this keeps them in step afterwards
const applyAccess = (a: Access) => {
  root.dataset.motion = a.still ? 'reduce' : ''
  root.dataset.size = a.size
  root.dataset.contrast = a.contrast ? 'more' : ''
  root.dataset.palette = a.safe ? 'safe' : ''
}

export const useAccess = create<Access & { setAccess: (next: Partial<Access>) => void }>(
  (set, get) => ({
    ...savedAccess(),
    setAccess: (next) => {
      const { setAccess: _, ...current } = get()
      const access = { ...current, ...next }
      applyAccess(access)
      set(next)
      writeStored('access', JSON.stringify(access))
    },
  }),
)
