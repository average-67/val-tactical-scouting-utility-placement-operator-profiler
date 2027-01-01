import { Swords } from 'lucide-react'
import { tipOn } from '@/lib/app/tips/tips'
import { APP } from '@/lib/game/app'
import type { TeamOption } from '@/lib/teams/team-option'
import { capitalise } from '@/lib/text/format'

type TeamCountsProps = { team: TeamOption }

export function TeamCounts({ team }: TeamCountsProps) {
  return (
    <span className="mt-0.5 flex w-fit items-center gap-3 text-caption text-faint">
      <span className="sr-only">{team.sub}</span>
      <span aria-hidden {...tipOn(capitalise(APP.unit))} className="flex items-center gap-1">
        <APP.unitIcon className="size-3.5" />
        {team.games}
      </span>
      <span aria-hidden {...tipOn('Series')} className="flex items-center gap-1">
        <Swords className="size-3.5" />
        {team.series}
      </span>
    </span>
  )
}
