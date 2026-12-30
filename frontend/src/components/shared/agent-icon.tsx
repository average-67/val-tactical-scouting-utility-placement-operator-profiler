import { Tip } from '@/components/shared/hint'
import { AGENTS, agentImage, portrait, ROLE_NAME, roleOf } from '@/lib/game/val-assets'
import { cn } from '@/lib/utils'
import { agentKey, capitalise } from '@/lib/text/format'

type AgentIconProps = {
  name: string
  size?: number
  className?: string
}

export function AgentIcon({ name, size = 24, className }: AgentIconProps) {
  const f = agentKey(name)
  const role = roleOf(name)
  const tip = {
    title: capitalise(name),
    sub: role && ROLE_NAME[role],
    picture: <AgentIcon name={name} size={20} />,
    quiet: true,
  }
  return (
    <Tip tip={tip}>
      <span
        className={cn(
          'relative inline-grid shrink-0 place-items-center overflow-hidden rounded-sm bg-secondary text-caption text-muted-foreground',
          className,
        )}
        style={{ width: size, height: size }}
      >
        {AGENTS.has(f) ? (
          <img src={agentImage(name)} alt={name} className="size-full" />
        ) : (
          name.slice(0, 1).toUpperCase()
        )}
      </span>
    </Tip>
  )
}

/** An agent as the picture of a tile: head and shoulders on the colour of the role. */
export const AgentArt = ({ name }: { name: string }) => (
  <span className="absolute inset-0 -z-10 overflow-hidden bg-linear-to-b from-tone/35 to-black in-data-[theme=light]:from-tone">
    {AGENTS.has(agentKey(name)) && (
      <img
        src={portrait(name)}
        alt=""
        loading="lazy"
        className="absolute top-2 left-1/2 h-[190%] max-w-none -translate-x-1/2"
      />
    )}
  </span>
)
