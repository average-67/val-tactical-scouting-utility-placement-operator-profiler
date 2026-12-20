import type { Flag } from '@/api/generated'
import { AccuracyKind } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import type { Line } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { flagText, flagUnit } from '@/lib/stats/flags'
import { capitalise } from '@/lib/text/format'

const REST: Partial<Record<Flag['kind'], string>> = {
  operator_hold: 'Plan entries that avoid its long angle, or flash and smoke it first.',
  operator_agent: "Track that player's position before you commit.",
  first_ban_in_event: 'Do not count on playing it.',
}

export function words(f: Flag): Line {
  return {
    lead: flagText(f),
    rest: (
      <>
        <Share share={{ count: f.count, total: f.total }} unit={flagUnit(f)} percent />.{' '}
        {REST[f.kind]}
      </>
    ),
  }
}

export function icon(f: Flag) {
  if (f.kind === AccuracyKind.operator_agent && f.subject)
    return <AgentIcon name={capitalise(f.subject)} size={20} />
  if (f.kind !== AccuracyKind.operator_hold && f.subject)
    return <MapImage map={f.subject} width={44} height={20} />
  return null
}
