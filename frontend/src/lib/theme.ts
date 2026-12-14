import { create } from 'zustand'

export type Theme = 'dark' | 'light'

const current = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

export const useTheme = create<{ theme: Theme; setTheme: (theme: Theme) => void }>(() => ({
  theme: current(),
  setTheme: (theme) => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // storage blocked: the theme holds for this visit
    }
  },
}))

new MutationObserver(() => useTheme.setState({ theme: current() })).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
