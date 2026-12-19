import { Palette as PaletteIcon } from 'lucide-react'
import { Tip } from '@/components/shared/hint'
import { Palette, usePalette } from '@/lib/app/theme'
import { Button } from '@/components/ui/button'

export function PaletteToggle() {
  const { palette, setPalette } = usePalette()
  const next = palette === Palette.a ? Palette.b : Palette.a
  const label = `Colors ${palette.toUpperCase()}, switch to ${next.toUpperCase()}`
  return (
    <Tip tip={label}>
      <Button
        aria-label={label}
        variant="ghost"
        className="inline-flex h-8 items-center gap-1.5 px-2 text-label text-muted-foreground hover:text-foreground"
        onClick={() => setPalette(next)}
      >
        <PaletteIcon className="size-4" />
        <span className="font-label">{palette.toUpperCase()}</span>
      </Button>
    </Tip>
  )
}
