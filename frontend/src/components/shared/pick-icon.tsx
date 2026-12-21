import type { ReactNode } from 'react'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon } from '@/components/shared/icons'
import { usePick } from '@/hooks/use-pick'
import { cn } from '@/lib/utils'

export type PickIconProps = {
  kind: 'champion' | 'agent' | 'ability'
  name: string
  size?: number
  count?: ReactNode
  className?: string
}

// The icon is the control: click filters the page by it, click again clears. Writes the filter row's `agent` or `ability` key (`champion` is LoL only).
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
        'inline-flex cursor-pointer items-center gap-1.5 rounded-sm p-0.5 hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring',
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
