import { useBackgroundEffects } from '@/lib/app/theme'
import { Backdrop } from './backdrop/backdrop'
import { Snow } from './snow'

export function Background() {
  const snow = useBackgroundEffects((s) => s.snow)
  return (
    <>
      <Backdrop />
      {snow && <Snow />}
    </>
  )
}
