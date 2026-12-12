import type { Suggestion } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { AbilityIcon } from '@/components/scout/dash'
import type { Line } from '@/components/scout/dash'
import { MapImage } from '@/components/scout/map-image'
import { RateText } from '@/components/scout/rate'
import { mapTitle } from '@/lib/format'
import { abilityTitle } from '@/lib/layer'

const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
const SIDE = { attacker: 'attack', defender: 'defence' } as const
const where = (s: Suggestion) => [s.map && `on ${mapTitle(s.map)}`, s.side && `on ${SIDE[s.side]}`].filter(Boolean).join(' ')

/** Each rule as the habit seen and the plan against it. Shares are first choices, not tested against results, and the page says so. */
export function words(s: Suggestion): Line {
  const at = where(s)
  switch (s.rule) {
    case 'operator_hold':
      return { lead: `Expect an Operator ${at}.`, rest: <>They hold one in <RateText rate={s.evidence} />. Plan entries that avoid its long angle, or flash and smoke it first.</> }
    case 'operator_agent':
      return { lead: `Their Operator is on ${title(s.subject ?? '')}.`, rest: <>That agent holds it in <RateText rate={s.evidence} /> of their Operator rounds. Track that player's position before you commit.</> }
    case 'spot':
      return { lead: `${abilityTitle(s.subject ?? '')} goes to the same spot ${at}.`, rest: <>In <RateText rate={s.evidence} />; a spot counts as a habit from {Math.round(s.threshold * 100)}% of rounds.</> }
    case 'first_ban':
      return { lead: `They ban ${mapTitle(s.subject ?? '')} first.`, rest: <>In <RateText rate={s.evidence} />. Do not count on playing it.</> }
    case 'eco_threat':
      return { lead: 'Their eco rounds are dangerous.', rest: <>They win <RateText rate={s.evidence} />. Hold angles and trade on their eco rather than peeking alone.</> }
  }
}

export function icon(s: Suggestion) {
  if (s.rule === 'operator_agent' && s.subject) return <AgentIcon name={title(s.subject)} size={20} />
  if (s.rule === 'spot' && s.subject) return <AbilityIcon ability={s.subject} size={20} />
  if (s.map) return <MapImage map={s.map} width={44} height={20} />
  return null
}
