import { VetoAction, VetoWho } from '@/api/generated'
import type { VetoStep } from '@/api/generated'
import { MapImage } from '@/components/shared/map-image'
import { MapName } from '@/components/shared/names'
import { TeamBadge } from '@/components/teams/team-badge'
import { useTeamList } from '@/hooks/use-teams'
import { tipOn } from '@/lib/app/tips'
import { mapImage, MapImageKind } from '@/lib/game/val-assets'
import type { TipCard } from '@/lib/stats/tip'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { mapsAt, type Turn } from '@/lib/veto/room'

const WORD = { ban: 'Ban', pick: 'Pick', decider: 'Decider' } as const

const DONE = { ban: 'Banned', pick: 'Picked' } as const

function stepCard(t: Turn & { map: string }, by: string): TipCard {
  return {
    title: mapTitle(t.map),
    sub: t.action === VetoAction.decider ? WORD.decider : `${DONE[t.action]} by ${by}`,
    picture: (
      <img
        src={mapImage(t.map, MapImageKind.list)}
        alt=""
        className="h-9 w-16 rounded-sm object-cover"
      />
    ),
  }
}

type VetoStepsProps = {
  turns: Turn[]
  now?: Turn
  plan?: VetoStep[]
  team: string
  opponent: string
  links?: boolean
}

/** The seven steps in a row: who, what, and the map that went, or our first name for it. */
export function VetoSteps({ turns, now, plan, team, opponent, links }: VetoStepsProps) {
  const { name, options } = useTeamList()
  return (
    <ol
      data-testid="veto-order"
      aria-label="Steps of the veto"
      className="grid grid-cols-7 gap-2 @max-md:grid-cols-4 @max-2xs:grid-cols-3"
    >
      {mapsAt(turns, plan).map((map, i) => {
        const t = turns[i]
        const ban = t.action === VetoAction.ban
        const slug = t.who === VetoWho.opponent ? opponent : team
        return (
          <li
            key={t.step}
            aria-current={t === now ? 'step' : undefined}
            {...tipOn(t.map ? stepCard({ ...t, map: t.map }, name(slug)) : undefined)}
            className={cn(
              'min-w-0 rounded-md border border-transparent bg-raised p-1.5 @md:p-2',
              t === now && 'border-brand bg-accent-tint',
            )}
          >
            <span className="flex h-5 items-center gap-1.5 text-label text-muted-foreground">
              {t.who !== VetoWho.both && (
                <>
                  <TeamBadge
                    slug={slug}
                    tag={options.find((o) => o.slug === slug)?.tag ?? name(slug)}
                    className="size-4"
                  />
                  <span className="sr-only">{name(slug)}</span>
                </>
              )}
              {WORD[t.action]}
            </span>
            <span className={cn('pointer-events-none mt-1.5 block', !t.map && 'opacity-40')}>
              {map ? (
                <MapImage
                  map={map}
                  className={cn('block !h-9 !w-full @3xl:!h-16', ban && t.map && 'grayscale')}
                />
              ) : (
                <span className="block h-9 rounded-sm border border-dashed border-line-strong @3xl:h-16" />
              )}
            </span>
            <span
              className={cn(
                'mt-1 block text-label break-words',
                t.map ? 'font-medium' : 'text-muted-foreground',
                t.map && ban && !links && 'line-through',
              )}
            >
              {t.map ? (
                links ? (
                  <MapName map={t.map} />
                ) : (
                  mapTitle(t.map)
                )
              ) : map ? (
                `${mapTitle(map)}?`
              ) : (
                'Open'
              )}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
