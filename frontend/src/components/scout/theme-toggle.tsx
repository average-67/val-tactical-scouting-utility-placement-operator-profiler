import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'

/** Dark or light; the first choice comes from the system (see the script in index.html), then from this button. */
export function ThemeToggle() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'dark')
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
      onClick={() => {
        document.documentElement.dataset.theme = next
        localStorage.setItem('theme', next)
        setTheme(next)
      }}
    >
      {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  )
}

/** A small pixel star by the logo for the holidays. */
export function PixelStar() {
  const px = ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...']
  return (
    <svg viewBox="0 0 7 7" className="-ml-1 size-3.5 self-start text-brand" aria-hidden shapeRendering="crispEdges">
      {px.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? <rect key={`${x}${y}`} x={x} y={y} width="1" height="1" fill="currentColor" /> : null)))}
    </svg>
  )
}
