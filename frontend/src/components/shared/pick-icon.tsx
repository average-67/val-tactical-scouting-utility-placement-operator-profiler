import type { ReactNode } from 'react'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon } from '@/components/shared/icons'
import { usePick } from '@/hooks/use-pick'
import { cn } from '@/lib/utils'

type PickIconProps = {
  kind: 'champion' | 'agent' | 'ability'
  name: string
  size?: number
  count?: ReactNode
  className?: string
}

export function PickIcon({ kind, name, size = 24, count, className }: PickIconProps) {
  const { pick, toggle } = usePick(kind === 'ability' ? 'ability' : 'agent')
  const on = pick === name
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Filter by ${name}`}
      onClick={() => toggle(name)}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1.5 rounded-sm p-0.5 pointer-coarse:min-h-10 pointer-coarse:min-w-10 pointer-coarse:justify-center hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring',
        on && 'bg-accent-tint',
        className,
      )}
    >
      {kind === 'ability' ? (
        <AbilityIcon ability={name} size={size} />
      ) : (
        <AgentIcon name={name} size={size} />
      )}
      {count}
    </button>
  )
}
