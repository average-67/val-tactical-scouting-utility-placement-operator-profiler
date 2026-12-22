import type { AccuracyResult, AccuracyRow, Share } from '@/api/generated'

export type { AccuracyResult as HoldsStatus, AccuracyRow, Share }

export const GREY_UNDER = 8

export const isSmall = (s: Share) => s.total < GREY_UNDER

export const percentOf = (s: Share) => Math.round((100 * s.count) / s.total)

export const live = (s: Share | null | undefined): s is Share => !!s && s.total > 0

export const solid = (s: Share | null | undefined): s is Share => live(s) && !isSmall(s)

export const percentText = (s: Share) => (s.total === 0 ? '–' : `${percentOf(s)}%`)

export const sumShares = (parts: Share[]): Share =>
  parts.reduce((a, p) => ({ count: a.count + p.count, total: a.total + p.total }), {
    count: 0,
    total: 0,
  })

export const shareText = (s: Share, unit: string) =>
  s.total > 0 ? `${s.count} of ${s.total} ${unit}` : null
