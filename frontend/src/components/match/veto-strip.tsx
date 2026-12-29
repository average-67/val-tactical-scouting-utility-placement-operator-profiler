import { type HistoryVeto, VetoAction, VetoWho } from '@/api/generated'
import { GoLink, GoPicture } from '@/components/shared/go'
import { Note } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { TeamBadge } from '@/components/teams/team-badge'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import { vetoSentence } from '@/lib/text/history-text'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import type { MatchPartProps } from './part'

const LOOK: Record<VetoAction, { word: string; plate: string }> = {
  [VetoAction.ban]: { word: 'Ban', plate: 'bg-chart-1 px-1.5 text-primary-foreground' },
  [VetoAction.pick]: { word: 'Pick', plate: 'bg-chart-2 px-1.5 text-background' },
  [VetoAction.decider]: { word: 'Decider', plate: 'bg-chart-5 px-1.5 text-background' },
}

type VetoTileProps = { step: HistoryVeto; team: string; opponent: string }

function VetoTile({ step, team, opponent }: VetoTileProps) {
  const { name, options } = useTeamList()
  const links = useLinks()
  const { word, plate } = LOOK[step.kind]
  const slug = step.who === VetoWho.team ? team : opponent
  const known = options.find((o) => o.slug === slug)
  return (
    <li
      data-tip={vetoSentence(step, name(team), name(opponent))}
      className="relative flex h-16 flex-col justify-between overflow-hidden rounded-md bg-black px-2 py-1.5 text-white"
    >
      <span aria-hidden className="pointer-events-none absolute inset-0">
        <MapImage
          map={step.map}
          className={cn(
            'block !size-full rounded-none opacity-45',
            step.kind === VetoAction.ban && 'grayscale',
          )}
        />
      </span>
      <GoLink
        go={links.map(step.map)}
        className="relative w-fit max-w-full text-label font-semibold [--accent-text:#fff] [--ring:#fff]"
      >
        {mapTitle(step.map)}
      </GoLink>
      <span className="relative flex items-center gap-2 pl-0.5 [--card:#000] [--foreground:#fff]">
        {step.who !== VetoWho.both && (
          <GoPicture go={known && links.team(slug)} label={name(slug)}>
            <TeamBadge slug={slug} tag={known?.tag ?? slug.slice(0, 3)} className="size-5" />
          </GoPicture>
        )}
        <span className={cn('rounded-xs text-caption leading-4 font-semibold', plate)}>{word}</span>
      </span>
    </li>
  )
}

export function PicksAndBans({ s, team }: MatchPartProps) {
  if (s.veto.length === 0) return <Note>The picks and bans of this match are not in the data.</Note>
  return (
    <ol className="grid grid-cols-2 gap-1.5 min-[430px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-7">
      {s.veto.map((v) => (
        <VetoTile key={v.step} step={v} team={team} opponent={s.opponent} />
      ))}
    </ol>
  )
}
