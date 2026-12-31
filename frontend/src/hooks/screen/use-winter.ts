import { stillMotion } from '@/lib/app/motion/motion'
import { useAccess, useBackgroundEffects } from '@/lib/app/theme'

const isWinter = () => [11, 0, 1].includes(new Date().getMonth())

export function useWinter() {
  const snow = useBackgroundEffects((s) => s.snow)
  const still = useAccess((s) => s.still)
  const on = snow && !still && isWinter()
  return { on, live: on && !stillMotion() }
}
