import { Flagged } from '@/components/shared/pictures/player-flag'
import { Tip } from '@/components/shared/tips/hint'
import { rem } from '@/lib/app/grow'
import { AGENTS, agentImage, portrait, ROLE_NAME, roleOf } from '@/lib/game/val-assets'
import { cn } from '@/lib/utils'
import { agentKey, capitalise } from '@/lib/text/format'

type AgentIconProps = {
  name: string
  player?: string
  size?: number
  className?: string
}

export function AgentIcon({ name, player, size = 24, className }: AgentIconProps) {
  const f = agentKey(name)
  const role = roleOf(name)
  const tip = { title: capitalise(name), sub: role && ROLE_NAME[role], quiet: true }
  return (
    <Flagged player={player} size={size}>
      <Tip tip={tip}>
        <span
          data-face
          className={cn(
            'relative inline-grid shrink-0 place-items-center overflow-hidden rounded-sm bg-secondary text-caption text-muted-foreground',
            player && 'rounded-full',
            className,
          )}
          style={{ width: rem(size), height: rem(size) }}
        >
          {AGENTS.has(f) ? (
            <img src={agentImage(name)} alt={name} className="size-full" />
          ) : (
            name.slice(0, 1).toUpperCase()
          )}
        </span>
      </Tip>
    </Flagged>
  )
}

export const AgentArt = ({ name }: { name: string }) => (
  <span className="absolute inset-0 -z-10 overflow-hidden bg-black before:absolute before:inset-0 before:bg-tone/35 before:fade-u in-data-[theme=light]:before:bg-tone/60">
    {AGENTS.has(agentKey(name)) && (
      <img
        src={portrait(name)}
        alt=""
        loading="lazy"
        className="turn lean absolute top-3 left-[54%] h-[190%] max-w-none -translate-x-1/2 [--by:4deg] [--turn:-4deg]"
      />
    )}
  </span>
)
