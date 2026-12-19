import { Switch } from '@/components/ui/switch'
import { Palette, usePalette } from '@/lib/app/theme'
import { cn } from '@/lib/utils'

const mark =
  'pointer-events-none absolute top-1 grid h-5.5 w-12.5 place-items-center font-label text-label font-medium'

export function PaletteToggle() {
  const { palette, setPalette } = usePalette()
  return (
    <div className="relative inline-flex">
      <Switch
        aria-label="bury7 colors"
        checked={palette === Palette.b}
        onCheckedChange={(on) => setPalette(on ? Palette.b : Palette.a)}
        className="w-27 max-lg:after:absolute max-lg:after:inset-x-0 max-lg:after:-inset-y-[11px] [&>span]:w-12.5 [&>span]:data-[state=checked]:translate-x-12.5"
      />
      <span
        aria-hidden="true"
        className={cn(mark, 'left-1 peer-data-[state=checked]:text-muted-foreground/70')}
      >
        texus
      </span>
      <span
        aria-hidden="true"
        className={cn(mark, 'right-1 peer-data-[state=unchecked]:text-muted-foreground/70')}
      >
        bury7
      </span>
    </div>
  )
}
