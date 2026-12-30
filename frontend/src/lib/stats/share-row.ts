import { isSmall, percentText, type Share, xOfN } from './shapes'
import type { TipRow } from './tip'

export const shareRow = (name: string, s: Share, unit?: string, look?: string): TipRow =>
  s.total
    ? {
        name,
        look,
        value: percentText(s),
        note: xOfN(s, unit),
        few: isSmall(s),
      }
    : { name, look, note: xOfN(s, unit) }
