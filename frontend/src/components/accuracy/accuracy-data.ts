import type { AccuracyRow } from '@/lib/stats/shapes'

export type Tally = { held: number; record: number; tooFew: number; all: number }

export const tally = (rows: AccuracyRow[]): Tally => ({
  held: rows.filter((r) => r.result === 'holds_up').length,
  record: rows.filter((r) => r.result === 'record_only').length,
  tooFew: rows.filter((r) => r.result === 'too_few_games').length,
  all: rows.length,
})

// The one weapon a call is about, when its kind names it; else no icon.
export const kindWeapon = (kind: string): 'operator' | 'outlaw' | undefined =>
  kind.startsWith('operator') ? 'operator' : kind.startsWith('outlaw') ? 'outlaw' : undefined

// A rate test carries no hit count: ours and the guess are both null.
export const isRateTest = (r: AccuracyRow) => !r.ours || !r.guess

export const rateSample = (r: AccuracyRow) =>
  r.maps
    ? `${r.maps.toLocaleString('en-US')} maps`
    : r.teams
      ? `${r.teams} teams`
      : r.series
        ? `${r.series} series`
        : undefined
