import type { ReactNode } from 'react'
import { AgentIcon } from '@/components/shared/agent-icon'
import type { GlyphName } from '@/lib/game/glyphs'
import { cn } from '@/lib/utils'

/** Examples for `/design`: real agents, made-up numbers. */
export const UNIT = 'rounds'
export const MARKS = ['crosshair', 'scope', 'spike', 'credits'] as const satisfies GlyphName[]

export const picture = (name: string, size: number, className?: string): ReactNode => (
  <AgentIcon name={name.toLowerCase()} size={size} className={cn('rounded-md', className)} />
)
export const ROWS = [
  { name: 'Jett', own: [31, 48], other: [22, 51] },
  { name: 'Omen', own: [24, 48], other: [30, 51] },
  { name: 'Sova', own: [19, 48], other: [12, 51] },
  { name: 'Killjoy', own: [12, 48], other: [27, 51] },
  { name: 'Raze', own: [9, 48], other: [6, 51] },
] as const
export const SIDES = ['Attack', 'Defence'] as const
