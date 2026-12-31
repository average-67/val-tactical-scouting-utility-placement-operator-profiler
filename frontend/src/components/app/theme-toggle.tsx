import { Moon, Sun } from 'lucide-react'
import { Tip } from '@/components/shared/tips/hint'
import { useTheme } from '@/lib/app/theme'
import { Button } from '@/components/ui/button'

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <Tip tip={`Switch to ${next} theme`}>
      <Button
        aria-label={`Switch to ${next} theme`}
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-foreground"
        onClick={() => setTheme(next)}
      >
        {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </Button>
    </Tip>
  )
}
