import { stillMotion } from '@/lib/app/motion'
import { useAccess, useBackgroundEffects } from '@/lib/app/theme'

// December to February
const isWinter = () => [11, 0, 1].includes(new Date().getMonth())

/** The winter drawings go with the Snow switch. `live`: they also react to the pointer. */
export function useWinter() {
  const snow = useBackgroundEffects((s) => s.snow)
  const still = useAccess((s) => s.still)
  const on = snow && !still && isWinter()
  return { on, live: on && !stillMotion() }
}
