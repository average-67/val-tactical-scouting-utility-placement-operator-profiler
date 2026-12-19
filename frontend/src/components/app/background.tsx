import { Palette, usePalette } from '@/lib/app/theme'
import { Backdrop } from './backdrop/backdrop'
import { PixelMap } from './pixel-map'

export function Background() {
  const palette = usePalette((s) => s.palette)
  return palette === Palette.b ? <PixelMap /> : <Backdrop />
}
