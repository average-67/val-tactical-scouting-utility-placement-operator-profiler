import type { Flag, OperatorOut, Share } from '@/api/generated'
import { AccuracyKind } from '@/api/generated'
import { capitalise, mapTitle } from '@/lib/text/format'
import { GAP } from '@/lib/stats/habits'
import { percentOf, sumShares } from '@/lib/stats/shapes'

export const flagUnit = (f: Pick<Flag, 'kind'>) =>
  f.kind === AccuracyKind.operator_hold || f.kind === AccuracyKind.operator_agent
    ? 'rounds'
    : 'series'

const NOTE: Partial<Record<AccuracyKind, string>> = {
  operator_hold: 'At the end of the buy phase',
  operator_agent: 'Of the rounds they hold one',
  first_ban_in_event: 'At this event',
  protect_best_win_rate: 'This team’s best map',
  protect_most_played: 'This team’s most played map',
}

export function flagText(f: Flag): string {
  const subject = f.subject ?? ''
  switch (f.kind) {
    case AccuracyKind.operator_hold:
      return 'They hold an Operator'
    case AccuracyKind.operator_agent:
      return `Their Operator is on ${capitalise(subject)}`
    case AccuracyKind.first_ban_in_event:
      return `They ban ${mapTitle(subject)} first`
    case AccuracyKind.protect_best_win_rate:
    case AccuracyKind.protect_most_played:
      return `Opponents ban ${mapTitle(subject)} first`
    default:
      return subject
  }
}

export function leagueOf(f: Flag, o: OperatorOut | undefined): Share | null {
  if (f.league || !o) return f.league
  if (f.kind === AccuracyKind.operator_hold) return f.side && o.league_hold[f.side]
  if (f.kind !== AccuracyKind.operator_agent) return null
  return sumShares(
    (o.holder_agents ?? []).map(({ agent, rounds }) => {
      const others = rounds - (o.by_agent?.find((a) => a.agent === agent)?.held.count ?? 0)
      return { count: agent === f.subject ? others : 0, total: others }
    }),
  )
}

export const standsOut = (f: Pick<Flag, 'count' | 'total' | 'league'>) =>
  !f.league || percentOf(f) - percentOf(f.league) >= GAP

const sameMap = (f: Flag, all: Flag[], kind: AccuracyKind) =>
  all.some((o) => o.kind === kind && o.subject === f.subject)

export const saidTwice = (f: Flag, all: Flag[]) =>
  f.kind === AccuracyKind.protect_most_played && sameMap(f, all, AccuracyKind.protect_best_win_rate)

export const flagNote = (f: Flag, all: Flag[]) =>
  f.kind === AccuracyKind.protect_best_win_rate && sameMap(f, all, AccuracyKind.protect_most_played)
    ? 'This team’s best and most played map'
    : NOTE[f.kind]
