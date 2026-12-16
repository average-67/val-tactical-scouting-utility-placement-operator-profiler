import type { Suggestion } from '@/api/generated'
import { abilityTitle } from '@/lib/map/layer'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'

export const evidenceWord = (e: string) =>
  e === 'repeats' ? 'Repeats in later games' : 'History only'

export function flagText(s: Suggestion): string {
  const on = s.map ? ` on ${mapTitle(s.map)}` : ''
  const side = s.side
    ? `When they ${s.side === 'attacker' ? 'attack' : 'defend'}${on}, `
    : on
      ? `On ${mapTitle(s.map ?? '')}, `
      : 'When they play, '
  const who = s.subject ? capitalise(s.subject) : ''
  if (s.why === 'spot')
    return `${side}they cast ${abilityTitle(s.subject ?? '')} from the same spot.`
  if (s.why === 'operator_agent') return `When they hold an Operator, ${who} has it.`
  if (s.why === 'operator_hold')
    return `${side}they hold an Operator${s.side ? ` on ${sideWord(s.side)}` : ''}.`
  if (s.why === 'first_ban') return `They ban ${mapTitle(s.subject ?? '')} first.`
  return `${capitalise(s.action)} ${s.subject ?? ''}${on}.`.replace('  ', ' ')
}
