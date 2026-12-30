import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

type LeagueLineProps = { at: number; look?: string } & Omit<ComponentProps<'span'>, 'className'>

export const LeagueLine = ({ at, look = 'bg-foreground', ...props }: LeagueLineProps) => (
  <span {...props} className={cn('absolute -inset-y-1 w-line', look)} style={{ left: `${at}%` }} />
)
