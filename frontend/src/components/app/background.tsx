import { useAccess, useBackgroundEffects } from '@/lib/app/theme'
import { Backdrop } from './backdrop/backdrop'
import { Snow } from '@/components/app/winter/snow'
import { SnowBits } from '@/components/app/winter/snow-bits'
import { useNoticing } from '@/hooks/screen/use-notice'
import { useWinter } from '@/hooks/screen/use-winter'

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
