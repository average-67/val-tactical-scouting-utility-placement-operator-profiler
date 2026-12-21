import { AgentIcon } from '@/components/shared/agent-icon'
import { MapImage } from '@/components/shared/map-image'
import { MAPS, weaponImage } from '@/lib/game/val-assets'

type SubjectIconProps = { subject?: { kind: 'weapon' | 'agent' | 'map'; name: string } }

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
    case 'agent':
      return <AgentIcon name={subject.name} size={24} />
    case 'map':
      return MAPS.has(subject.name) ? <MapImage map={subject.name} width={44} height={20} /> : null
  }
}
