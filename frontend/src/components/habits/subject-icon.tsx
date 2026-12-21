import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon } from '@/components/shared/icons'
import { MapImage } from '@/components/shared/map-image'
import type { SeenSubject } from '@/lib/game/seen-most'
import { MAPS, weaponImage } from '@/lib/game/val-assets'

type SubjectIconProps = { subject?: SeenSubject | { kind: 'map'; name: string } }

// Data-size image for what a line names; nothing when the name is not in the catalog.
export function SubjectIcon({ subject }: SubjectIconProps) {
  if (!subject) return null
  switch (subject.kind) {
    case 'weapon':
      return (
        <img
          src={weaponImage(subject.name)}
          alt="Operator"
          className="h-5 w-11 shrink-0 object-contain"
        />
      )
    case 'ability':
      return <AbilityIcon ability={subject.name} size={24} />
    case 'agent':
      return <AgentIcon name={subject.name} size={24} />
    case 'map':
      return MAPS.has(subject.name) ? <MapImage map={subject.name} width={44} height={20} /> : null
  }
}
