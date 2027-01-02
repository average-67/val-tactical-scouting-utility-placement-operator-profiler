import { Trophy } from 'lucide-react'

export const LeagueSign = () => (
  <Trophy aria-hidden className="mr-1 inline size-3.5 align-[-0.125rem]" />
)

type LeagueLineProps = { at: number }

export const LeagueLine = ({ at }: LeagueLineProps) => (
  <span className="absolute -inset-y-1 w-line bg-foreground" style={{ left: `${at}%` }} />
)
