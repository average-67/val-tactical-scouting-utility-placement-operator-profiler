import type { Flag } from '@/api/generated'
import { Side, Evidence } from '@/api/generated'
import { abilityTitle } from '@/lib/map/layer'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'

export const evidenceWord = (e: string) =>
  e === Evidence.repeats ? 'Repeats in later games' : 'History only'

export const repeatsFirst = (a: { evidence: string }, b: { evidence: string }) =>
  Number(b.evidence === Evidence.repeats) - Number(a.evidence === Evidence.repeats)

export const heldWord = (e: string) => (e === Evidence.repeats ? 'Held' : 'History only')

export const testedWord = (e: string) => (e === Evidence.repeats ? 'Yes, tested' : 'History only')

export function flagText(s: Flag): string {
  const on = s.map ? ` on ${mapTitle(s.map)}` : ''
  const side = s.side
    ? `When they ${s.side === Side.attacker ? 'attack' : 'defend'}${on}, `
    : on
      ? `On ${mapTitle(s.map ?? '')}, `
      : 'When they play, '
  const who = capitalise(s.subject)
  if (s.why === 'spot') return `${side}they cast ${abilityTitle(s.subject)} from the same spot.`
  if (s.why === 'operator_agent') return `When they hold an Operator, ${who} has it.`
  if (s.why === 'operator_hold')
    return `${side}they hold an Operator${s.side ? ` on ${sideWord(s.side)}` : ''}.`
  return `They ban ${mapTitle(s.subject)} first.`
}
