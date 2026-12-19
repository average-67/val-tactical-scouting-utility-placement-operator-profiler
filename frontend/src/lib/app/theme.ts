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

new MutationObserver(() => useTheme.setState({ theme: current() })).observe(root, {
  attributes: true,
  attributeFilter: ['data-theme'],
})
