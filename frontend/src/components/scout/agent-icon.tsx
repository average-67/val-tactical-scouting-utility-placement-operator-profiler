import { cn } from '@/lib/utils'

// shortcut: only the portraits extracted from the catalog exist; others fall back to the initial.
const HAVE = new Set(
  'astra breach chamber clove cypher deadlock fade gekko harbor iso jett kayo killjoy neon omen raze skye sova viper'.split(' '),
)
const file = (agent: string) => agent.toLowerCase().replace(/[^a-z]/g, '')

export function AgentIcon({ name, size = 24, className }: { name: string; size?: number; className?: string }) {
  const f = file(name)
  return (
    <span
      className={cn('relative inline-grid shrink-0 place-items-center overflow-hidden rounded-sm bg-secondary text-caption text-muted-foreground', className)}
      style={{ width: size, height: size }}
      title={name}
    >
      {HAVE.has(f) ? <img src={`/val/${f}.webp`} alt={name} className="icon-pop size-full" /> : name.slice(0, 1).toUpperCase()}
    </span>
  )
}

