import { Switch } from '@/components/ui/switch'
import { Palette, usePalette } from '@/lib/app/theme'
import { cn } from '@/lib/utils'

const side =
  'inline-flex cursor-pointer items-center font-label text-label font-medium max-lg:min-h-11'

export function PaletteToggle() {
  const { palette, setPalette } = usePalette()
  const isB = palette === Palette.b
  return (
    <div
      className="group inline-flex items-center gap-2"
      data-state={isB ? 'checked' : 'unchecked'}
    >
      <span
        aria-hidden="true"
        className={cn(side, 'group-data-[state=checked]:text-muted-foreground/70')}
        onClick={() => setPalette(Palette.a)}
      >
        A
      </span>
      <Switch
        aria-label="Colors B"
        checked={isB}
        onCheckedChange={(on) => setPalette(on ? Palette.b : Palette.a)}
      />
      <span
        aria-hidden="true"
        className={cn(side, 'group-data-[state=unchecked]:text-muted-foreground/70')}
        onClick={() => setPalette(Palette.b)}
      >
        B
      </span>
    </div>
  )
}
