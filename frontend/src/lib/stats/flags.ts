import type { Flag } from '@/api/generated'
import { AccuracyKind, Side } from '@/api/generated'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'

// The unit of a flag's count and total, by its kind.
export const flagUnit = (f: Pick<Flag, 'kind'>) =>
  f.kind === AccuracyKind.operator_hold || f.kind === AccuracyKind.operator_agent
    ? 'rounds'
    : 'series'

export function flagText(f: Flag): string {
  const subject = f.subject ?? ''
  switch (f.kind) {
    case AccuracyKind.operator_hold:
      return `When they ${f.side === Side.attacker ? 'attack' : 'defend'}, they hold an Operator${f.side ? ` on ${sideWord(f.side)}` : ''}.`
    case AccuracyKind.operator_agent:
      return `When they hold an Operator, ${capitalise(subject)} has it.`
    case AccuracyKind.first_ban_in_event:
      return `They ban ${mapTitle(subject)} first.`
    case AccuracyKind.protect_best_win_rate:
      return `Opponents ban ${mapTitle(subject)} first, your best map.`
    case AccuracyKind.protect_most_played:
      return `Opponents ban ${mapTitle(subject)} first, your most played map.`
    default:
      return subject
  }
}
