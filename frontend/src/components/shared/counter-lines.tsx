import type { Suggestion } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon } from '@/components/shared/icons'
import type { Line } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { RateText } from '@/components/shared/rate'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'

const where = (s: Suggestion) =>
  [s.map && `on ${mapTitle(s.map)}`, s.side && `on ${sideWord(s.side)}`].filter(Boolean).join(' ')
const sentence = (text: string, s: Suggestion) => [text, where(s)].filter(Boolean).join(' ') + '.'

export function words(s: Suggestion): Line {
  switch (s.rule) {
    case 'operator_hold':
      return {
        lead: sentence('Expect an Operator', s),
        rest: (
          <>
            They hold one in <RateText rate={s.evidence} />. Plan entries that avoid its long angle,
            or flash and smoke it first.
          </>
        ),
      }
    case 'operator_agent':
      return {
        lead: `Their Operator is on ${capitalise(s.subject ?? '')}.`,
        rest: (
          <>
            That agent holds it in <RateText rate={s.evidence} /> of their Operator rounds. Track
            that player's position before you commit.
          </>
        ),
      }
    case 'spot':
      return {
        lead: sentence(`${abilityTitle(s.subject ?? '')} goes to the same spot`, s),
        rest: (
          <>
            In <RateText rate={s.evidence} />; a spot counts as a habit from{' '}
            {Math.round(s.threshold * 100)}% of rounds.
          </>
        ),
      }
    case 'first_ban':
      return {
        lead: `They ban ${mapTitle(s.subject ?? '')} first.`,
        rest: (
          <>
            In <RateText rate={s.evidence} />. Do not count on playing it.
          </>
        ),
      }
    case 'eco_threat':
      return {
        lead: 'Their eco rounds are dangerous.',
        rest: (
          <>
            They win <RateText rate={s.evidence} />. Hold angles and trade on their eco rather than
            peeking alone.
          </>
        ),
      }
  }
}

export function icon(s: Suggestion) {
  if (s.rule === 'operator_agent' && s.subject)
    return <AgentIcon name={capitalise(s.subject)} size={20} />
  if (s.rule === 'spot' && s.subject) return <AbilityIcon ability={s.subject} size={20} />
  if (s.map) return <MapImage map={s.map} width={44} height={20} />
  return null
}
