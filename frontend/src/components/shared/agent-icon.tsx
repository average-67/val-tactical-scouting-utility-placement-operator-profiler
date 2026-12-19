import { Tip } from '@/components/shared/hint'
import { AGENTS, agentImage } from '@/lib/game/val-assets'
import { cn } from '@/lib/utils'
import { agentKey, capitalise } from '@/lib/text/format'

type AgentIconProps = {
  name: string
  size?: number
  className?: string
}

export function AgentIcon({ name, size = 24, className }: AgentIconProps) {
  const f = agentKey(name)
  return (
    <Tip tip={capitalise(name)}>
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
