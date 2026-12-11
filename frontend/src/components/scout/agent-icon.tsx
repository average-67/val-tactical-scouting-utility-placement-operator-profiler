import { AGENTS } from '@/lib/val-assets'
import { cn } from '@/lib/utils'

const file = (agent: string) => agent.toLowerCase().replace(/[^a-z]/g, '')

export function AgentIcon({ name, size = 24, className }: { name: string; size?: number; className?: string }) {
  const f = file(name)
  return (
    <span
      className={cn('relative inline-grid shrink-0 place-items-center overflow-hidden rounded-sm bg-secondary text-caption text-muted-foreground', className)}
      style={{ width: size, height: size }}
      title={name}
    >
      {AGENTS.has(f) ? <img src={`/val/${f}.webp`} alt={name} className="icon-pop size-full" /> : name.slice(0, 1).toUpperCase()}
    </span>
  )
}
