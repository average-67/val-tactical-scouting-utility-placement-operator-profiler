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

export const RARE_UNDER = 3

export const isRare = (s: Share) => percent(s) < RARE_UNDER

export const countText = (n: number) => n.toLocaleString('en-US')

export const fraction = (s: Share) =>
  s.total ? `${countText(s.count)}/${countText(s.total)}` : '—'

export const unitOf = (n: number, unit: string) =>
  n === 1 && unit !== 'series' ? unit.replace(/(?:(?<=ss)es|s)(?= won$|$)/, '') : unit

export const xOfN = (s: Share, unit: string = APP.unit) =>
  s.total ? `${fraction(s)} ${unitOf(s.total, unit)}` : `no ${unit}`

const ONLY_COUNT = /^[\d,/]+ (games?|maps?|rounds?|series)$/

export const countOf = (value: unknown, sample: unknown) =>
  typeof sample === 'string' &&
  (ONLY_COUNT.test(sample) ||
    (typeof value === 'string' && value.endsWith('%') && /^\d/.test(sample)))
    ? sample
    : undefined

export const NONE = 'none in this window'

export const wholePercent = (value: number) =>
  value > 0 && value < 0.5 ? '<1%' : `${Math.round(value)}%`

export const percentText = (s: Share) => (s.total === 0 ? '0%' : wholePercent(pct(s)))

export const shareText = (s: Share, unit?: string) =>
  s.total === 0 ? NONE : `${percentText(s)} (${xOfN(s, unit)})`

export const numberOf = (s: Share, unit: string = APP.unit) => ({
  value: percentText(s),
  sample: xOfN(s, unit),
  ...(isSmall(s) && { few: true }),
})

export const sumShares = (parts: Share[]): Share =>
  parts.reduce((a, p) => ({ count: a.count + p.count, total: a.total + p.total }), {
    count: 0,
    total: 0,
  })

export const leagueOf = (league?: Share | number | null) => {
  if (typeof league === 'number') return league
  return solid(league) ? pct(league) : undefined
}
