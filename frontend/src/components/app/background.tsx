import { useAccess, useBackgroundEffects } from '@/lib/app/theme'
import { Backdrop } from './backdrop/backdrop'
import { Snow } from './snow'
import { SnowBits } from './winter/snow-bits'
import { useNoticing } from '@/hooks/use-notice'
import { useWinter } from '@/hooks/use-winter'

export function Background() {
  const snow = useBackgroundEffects((s) => s.snow)
  const still = useAccess((s) => s.still)
  const { live } = useWinter()
  useNoticing(live)
  return (
    <>
      <Backdrop />
      {snow && !still && <Snow />}
      {live && <SnowBits />}
    </>
  )
}
