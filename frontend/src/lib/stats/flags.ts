import type { Flag } from '@/api/generated'
import { AccuracyKind } from '@/api/generated'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import { percentOf } from '@/lib/stats/shapes'

// The unit of a flag's count and total, by its kind.
export const flagUnit = (f: Pick<Flag, 'kind'>) =>
  f.kind === AccuracyKind.operator_hold || f.kind === AccuracyKind.operator_agent
    ? 'rounds'
    : 'series'

export function flagText(f: Flag): string {
  const subject = f.subject ?? ''
  switch (f.kind) {
    case AccuracyKind.operator_hold:
      return `They hold an Operator${f.side ? ` on ${sideWord(f.side)}` : ''}`
    case AccuracyKind.operator_agent:
      return `Their Operator is on ${capitalise(subject)}`
    case AccuracyKind.first_ban_in_event:
      return `They ban ${mapTitle(subject)} first`
    case AccuracyKind.protect_best_win_rate:
      return `Opponents ban ${mapTitle(subject)} first, their best map`
    case AccuracyKind.protect_most_played:
      return `Opponents ban ${mapTitle(subject)} first, their most played map`
    default:
      return subject
  }
}

// A call is worth a plan only where the team does it more than the league; one the league has no
// figure for stands on its own count.
export const standsOut = (f: Pick<Flag, 'count' | 'total' | 'league'>) =>
  !f.league || percentOf({ count: f.count, total: f.total }) > percentOf(f.league)
