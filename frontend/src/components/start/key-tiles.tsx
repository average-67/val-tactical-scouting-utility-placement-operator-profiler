import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { Block } from '@/components/shared/layout/block'
import { GoLink } from '@/components/shared/layout/go'
import { tipOn } from '@/lib/app/tips/tips'
import { percentText } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { SHEET_MARKS } from '@/lib/game/glyphs'
import { teamTarget } from '@/lib/nav/nav'
import type { Key } from '@/lib/report/key'

export type KeyCard = Key & { art: ReactNode; nextArt?: ReactNode }

type KeyTilesProps = { team: string; window: string; vs?: string; keys: KeyCard[] }

export function KeyTiles({ team, window, vs, keys }: KeyTilesProps) {
  if (keys.length === 0) return null
  return (
    <Block
      mark={SHEET_MARKS.keys!}
      title="How to beat them"
      lead="What to take away from them, and what comes next."
      sub="Counted in their games of this window: what they did, not a promise. The match report opens with the same three."
      aside={
        <GoLink go={teamTarget(team, 'report', { window, vs })} className="text-accent-text">
          Match report <ArrowRight aria-hidden className="inline size-3.5" />
        </GoLink>
      }
    >
      <ol className="grid gap-3 @2xl:grid-cols-3">
        {keys.map(({ next, ...x }) => (
          <li key={x.k} className="turns flex flex-col overflow-hidden rounded-md bg-raised">
            <PhotoTile
              art={<span className="stage absolute inset-0 isolate -z-10">{x.art}</span>}
              above={
                <b className="mb-1 inline-block rounded-xs bg-brand px-1.5 text-label font-bold text-primary-foreground [text-shadow:none]">
                  {x.verb}
                </b>
              }
              name={<span className="text-section">{x.title}</span>}
              note={x.counts}
              share={x.share}
              unit={x.unit}
              bar
              tip={shareCard(`${x.verb} ${x.title}`, x.share, { unit: x.unit, hint: x.why })}
              className="h-64"
            />
            {next && (
              <p
                {...tipOn(
                  next.share && shareCard(next.title, next.share, { unit: x.unit, sub: next.note }),
                )}
                className="flex min-h-14 items-center gap-3 p-2 pr-3"
              >
                {x.nextArt}
                <span className="grid grow leading-5">
                  <span className="text-caption text-muted-foreground">{next.note}</span>
                  <b className="font-semibold">{next.title}</b>
                </span>
                {next.share && (
                  <b className="font-label text-kpi-sm font-bold">{percentText(next.share)}</b>
                )}
              </p>
            )}
          </li>
        ))}
      </ol>
    </Block>
  )
}
