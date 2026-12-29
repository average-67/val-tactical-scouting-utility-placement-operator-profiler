import { APP } from '@/lib/game/app'
import { countText } from '@/lib/stats/shapes'

export const unitCount = (n: number, unit: string = APP.unit) =>
  `${countText(n)} ${n === 1 ? unit.slice(0, -1) : unit}`

export const signedText = (n: number) =>
  Math.round(n).toLocaleString('en-US', { signDisplay: 'exceptZero' })

export const toHundred = (n: number) => Math.round(n / 100) * 100

export const inThousands = (n: number, options?: Intl.NumberFormatOptions) =>
  `${(toHundred(n) / 1000).toLocaleString('en-US', { minimumFractionDigits: 1, ...options })}k`

export const gapInThousands = (gap: number) =>
  toHundred(gap) ? inThousands(gap, { signDisplay: 'always' }) : '0'
