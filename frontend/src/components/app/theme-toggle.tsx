import { Moon, Sun } from 'lucide-react'
import { Tip } from '@/components/shared/hint'
import { useTheme } from '@/lib/app/theme'

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <Tip tip={`Switch to ${next} theme`}>
      <button
        type="button"
        aria-label={`Switch to ${next} theme`}
        className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        onClick={() => setTheme(next)}
      >
        {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </button>
    </Tip>
  )
}
