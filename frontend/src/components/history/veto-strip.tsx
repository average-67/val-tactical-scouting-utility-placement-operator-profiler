import { Link } from '@tanstack/react-router'
import { type HistoryVeto, VetoAction, VetoWho } from '@/api/generated'
import { useCarriedSearch } from '@/components/app/sidebar-context'
import { MapImage } from '@/components/shared/map-image'
import { TeamBadge } from '@/components/teams/team-badge'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'
import { teamTarget } from '@/lib/nav/nav'
import { tip } from '@/lib/stats/tip'
import { vetoSentence } from '@/lib/text/history-text'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const LOOK: Record<VetoAction, { word: string; edge: string; plate: string }> = {
  [VetoAction.ban]: {
    word: 'Ban',
    edge: 'border-chart-1',
    plate: 'bg-chart-1 px-1.5 text-primary-foreground',
  },
  [VetoAction.pick]: {
    word: 'Pick',
    edge: 'border-chart-2',
    plate: 'bg-chart-2 px-1.5 text-background',
  },
  [VetoAction.decider]: {
    word: 'Decider',
    edge: 'border-chart-5',
    plate: 'bg-chart-5 px-1.5 text-background',
  },
}

type VetoStripProps = { steps: HistoryVeto[]; team: string; opponent: string }

export function VetoStrip({ steps, team, opponent }: VetoStripProps) {
  const { name, options } = useTeamList()
  const { window } = usePageSearch()
  const { vs } = useCarriedSearch(team, true)
  return (
    <ol className="grid grid-cols-3 gap-1.5 sm:grid-cols-7">
      {steps.map((v) => {
        const { word, edge, plate } = LOOK[v.kind]
        const slug = v.who === VetoWho.team ? team : opponent
        const sentence = vetoSentence(v, name(team), name(opponent))
        return (
          <li key={v.step}>
            <Link
              {...teamTarget(team, 'veto', { window, vs })}
              hash={v.map}
              aria-label={`${mapTitle(v.map)} ${word}: ${sentence}`}
              data-tip={tip(sentence, `Open how often ${name(team)} bans and picks it`)}
              className={cn(
                'tap relative flex h-12 flex-col justify-between overflow-hidden rounded-md border bg-black px-2 py-1 text-white !no-underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
                edge,
              )}
            >
              <span aria-hidden className="pointer-events-none absolute inset-0">
                <MapImage
                  map={v.map}
                  className={cn(
                    'block !size-full rounded-none opacity-45',
                    v.kind === VetoAction.ban && 'grayscale',
                  )}
                />
              </span>
              <span className="relative truncate text-label font-semibold">{mapTitle(v.map)}</span>
              <span className="relative flex items-center gap-1.5">
                {v.who !== VetoWho.both && (
                  <TeamBadge
                    slug={slug}
                    tag={options.find((o) => o.slug === slug)?.tag ?? slug.slice(0, 3)}
                    className="size-4"
                  />
                )}
                <span className={cn('rounded-xs text-caption leading-4 font-semibold', plate)}>
                  {word}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}
