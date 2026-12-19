import { Palette, usePalette, useSnow } from '@/lib/app/theme'
import { Backdrop } from './backdrop/backdrop'
import { PixelMap } from './pixel-map'
import { Snow } from './snow'

export function Background() {
  const palette = usePalette((s) => s.palette)
  const snow = useSnow((s) => s.snow)
  return (
    <>
      {palette === Palette.b ? <PixelMap /> : <Backdrop />}
      {snow && <Snow />}
    </>
  )
}
