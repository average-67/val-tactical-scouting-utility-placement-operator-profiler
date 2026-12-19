import { useSnow } from '@/lib/app/theme'
import { Backdrop } from './backdrop/backdrop'
import { Snow } from './snow'

export function Background() {
  const snow = useSnow((s) => s.snow)
  return (
    <>
      <Backdrop />
      {snow && <Snow />}
    </>
  )
}
