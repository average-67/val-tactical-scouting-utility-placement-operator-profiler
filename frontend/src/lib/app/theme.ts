import { create } from 'zustand'

export type Theme = 'dark' | 'light'

export const Palette = { a: 'a', b: 'b' } as const
export type Palette = (typeof Palette)[keyof typeof Palette]

const root = document.documentElement

const current = (): Theme => (root.dataset.theme === 'light' ? 'light' : 'dark')
const currentPalette = (): Palette => (root.dataset.palette === Palette.b ? Palette.b : Palette.a)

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

export const usePalette = create<{ palette: Palette; setPalette: (palette: Palette) => void }>(
  () => ({
    palette: currentPalette(),
    setPalette: (palette) => {
      root.dataset.palette = palette
      save('palette', palette)
    },
  }),
)

const savedSnow = () => {
  try {
    return localStorage.getItem('snow') !== 'off'
  } catch {
    return true
  }
}

export const useSnow = create<{ snow: boolean; setSnow: (snow: boolean) => void }>((set) => ({
  snow: savedSnow(),
  setSnow: (snow) => {
    set({ snow })
    save('snow', snow ? 'on' : 'off')
  },
}))

new MutationObserver(() => {
  useTheme.setState({ theme: current() })
  usePalette.setState({ palette: currentPalette() })
}).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-palette'] })
