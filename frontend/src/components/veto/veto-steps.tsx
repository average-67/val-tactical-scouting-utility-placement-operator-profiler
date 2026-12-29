import { VetoAction, VetoWho } from '@/api/generated'
import type { VetoStep } from '@/api/generated'
import { MapImage } from '@/components/shared/map-image'
import { TeamBadge } from '@/components/teams/team-badge'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { likelyAt, type Turn } from '@/lib/veto/room'

const WORD = { ban: 'Ban', pick: 'Pick', decider: 'Decider' } as const

type VetoStepsProps = {
  turns: Turn[]
  now?: Turn
  plan?: VetoStep[]
  slugOf: (who: VetoWho) => string
  nameOf: (who: VetoWho) => string
  tagOf: (who: VetoWho) => string
}

/** The seven steps in a row: who, what, and the map that went, or the one their history points to. */
export const VetoSteps = ({ turns, now, plan, slugOf, nameOf, tagOf }: VetoStepsProps) => (
  <ol
    data-testid="veto-order"
    aria-label="Steps of the veto"
    tabIndex={0}
    className="grid grid-cols-7 gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-ring max-sm:flex max-sm:overflow-x-auto max-sm:pb-2"
  >
    {turns.map((t) => {
      const map = t.map ?? likelyAt(t, plan)
      const ban = t.action === VetoAction.ban
      return (
        <li
          key={t.step}
          aria-current={t === now ? 'step' : undefined}
          className={cn(
            'relative min-w-0 border-t-3 border-border px-1 py-2 max-sm:w-28 max-sm:shrink-0',
            t === now && 'border-brand bg-accent-tint',
          )}
        >
          <span className="flex h-5 items-center gap-1.5 text-label text-muted-foreground">
            {t.who !== VetoWho.both && (
              <TeamBadge slug={slugOf(t.who)} tag={tagOf(t.who)} className="size-4" />
            )}
            {WORD[t.action]}
            <span className="sr-only">{nameOf(t.who)}</span>
          </span>
          <span className={cn('mt-1.5 block', !t.map && 'opacity-40')}>
            {map ? (
              <MapImage
                map={map}
                height={36}
                className={cn('block !w-full', ban && t.map && 'grayscale')}
              />
            ) : (
              <span className="block h-9 rounded-sm border border-dashed border-line-strong" />
            )}
          </span>
          <span
            className={cn(
              'mt-1 block truncate text-label',
              t.map ? 'font-medium' : 'text-muted-foreground',
              t.map && ban && 'line-through',
            )}
          >
            {t.map ? mapTitle(t.map) : map ? `${mapTitle(map)}?` : 'Open'}
          </span>
        </li>
      )
    })}
  </ol>
)
