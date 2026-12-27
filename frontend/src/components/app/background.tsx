import { useAccess, useBackgroundEffects } from '@/lib/app/theme'
import { Backdrop } from './backdrop/backdrop'
import { Snow } from './snow'
import { SnowBits } from './winter/snow-bits'
import { useWinter } from '@/hooks/use-winter'

export function Background() {
  const snow = useBackgroundEffects((s) => s.snow)
  const still = useAccess((s) => s.still)
  const { live } = useWinter()
  return (
    <>
      <Backdrop />
      {snow && !still && <Snow />}
      {live && <SnowBits />}
    </>
  )
}
