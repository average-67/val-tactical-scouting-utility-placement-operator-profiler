import { APP } from '@/lib/game/app'
import { countText } from '@/lib/stats/shapes'

export const unitCount = (n: number) =>
  `${countText(n)} ${n === 1 ? APP.unit.slice(0, -1) : APP.unit}`
