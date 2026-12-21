import { useAccess, useBackgroundEffects } from '@/lib/app/theme'
import { Backdrop } from './backdrop/backdrop'
import { Snow } from './snow'

export function Background() {
  const snow = useBackgroundEffects((s) => s.snow)
  const still = useAccess((s) => s.still)
  return (
    <>
      <Backdrop />
      {snow && !still && <Snow />}
    </>
  )
}
