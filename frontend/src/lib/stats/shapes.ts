import type { AccuracyResult, AccuracyRow, Share } from '@/api/generated'
import { APP } from '@/lib/game/app'

export type { AccuracyResult as HoldsStatus, AccuracyRow, Share }

export const GREY_UNDER = 8

export const isSmall = (s: Share) => s.total < GREY_UNDER

export const isFaded = (s: Share) => s.count > 0 && isSmall(s)

export const percentOf = (s: Share) => Math.round((100 * s.count) / s.total)

export const rankOf = (s: Share) => (isSmall(s) ? -1 : percentOf(s))

export const live = (s: Share | null | undefined): s is Share => !!s && s.total > 0

export const solid = (s: Share | null | undefined): s is Share => live(s) && !isSmall(s)

export const pct = (s: Share) => (s.total > 0 ? (100 * s.count) / s.total : 0)

export const percent = (s: Share) => Math.round(pct(s))

export const countText = (n: number) => n.toLocaleString('en-US')

export const fraction = (s: Share) => `${countText(s.count)}/${countText(s.total)}`

export const unitOf = (n: number, unit: string) =>
  n === 1 && unit !== 'series' ? unit.replace(/s(?= won$|$)/, '') : unit

export const xOfN = (s: Share, unit: string = APP.unit) => `${fraction(s)} ${unitOf(s.total, unit)}`

export const NONE = 'none in this window'

export const wholePercent = (value: number) =>
  value > 0 && value < 0.5 ? '<1%' : `${Math.round(value)}%`

export const percentText = (s: Share) => (s.total === 0 ? '—' : wholePercent(pct(s)))

export const rateText = (s: Share) => (live(s) && isSmall(s) ? fraction(s) : percentText(s))

export const mainNumber = (s: Share, unit: string = APP.unit) => ({
  value: rateText(s),
  sample: isSmall(s) ? `Fewer than ${GREY_UNDER} ${unit}` : xOfN(s, unit),
})

/** "47% (146/310 kills)"; under 8 only the count. */
export const shareText = (s: Share, unit?: string) =>
  s.total === 0 ? NONE : isSmall(s) ? xOfN(s, unit) : `${percentText(s)} (${xOfN(s, unit)})`

/** A share as a number and what it was counted from: "44%" and "7/16 maps", under 8 "3/5" and "maps". */
export const numberOf = (s: Share, unit: string = APP.unit) =>
  isSmall(s)
    ? { value: `${s.count}/${s.total}`, sample: unit }
    : { value: percentText(s), sample: xOfN(s, unit) }

export const sumShares = (parts: Share[]): Share =>
  parts.reduce((a, p) => ({ count: a.count + p.count, total: a.total + p.total }), {
    count: 0,
    total: 0,
  })
