import { useId } from 'react'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Palette, usePalette } from '@/lib/app/theme'

export function PaletteToggle() {
  const { palette, setPalette } = usePalette()
  const id = useId()
  return (
    <div className="flex items-center gap-2">
      <Switch
        id={id}
        checked={palette === Palette.b}
        onCheckedChange={(on) => setPalette(on ? Palette.b : Palette.a)}
      />
      <Label htmlFor={id} className="whitespace-nowrap text-muted-foreground max-lg:min-h-11">
        Colors B
      </Label>
    </div>
  )
}
