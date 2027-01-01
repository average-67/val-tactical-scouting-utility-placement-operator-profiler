import { Trophy } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export const LeagueSign = () => (
  <Trophy aria-hidden className="mr-1 inline size-3.5 align-[-0.125rem]" />
)

type LeagueLineProps = { at: number; look?: string } & Omit<ComponentProps<'span'>, 'className'>

export const LeagueLine = ({ at, look = 'bg-foreground', ...props }: LeagueLineProps) => (
  <span {...props} className={cn('absolute -inset-y-1 w-line', look)} style={{ left: `${at}%` }} />
)
