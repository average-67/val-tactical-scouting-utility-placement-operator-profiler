import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { ShareBar } from '@/components/shared/charts/bars'
import { withCounts } from '@/components/shared/charts/share'
import { ShareFigure } from '@/components/shared/cards/stat'
import { Block } from '@/components/shared/layout/block'
import { GoLink } from '@/components/shared/layout/go'
import { tipOn } from '@/lib/app/tips/tips'
import { shareCard } from '@/lib/stats/tip-cards'
import type { Tone } from '@/lib/game/tones'
import { SHEET_MARKS } from '@/lib/game/glyphs'
import { teamTarget } from '@/lib/nav/nav'
import type { Key } from '@/lib/report/key'

export type KeyCard = Key & { art: ReactNode; tone?: Tone }

type KeyTilesProps = { team: string; window: string; vs?: string; keys: KeyCard[] }

export function KeyTiles({ team, window, vs, keys }: KeyTilesProps) {
  if (keys.length === 0) return null
  return (
    <Block
      mark={SHEET_MARKS.keys!}
      title="How to beat them"
      lead="What to take away from them, and what to do about it."
      sub="Counted in their games of this window: what they did, not a promise. The match report opens with the same three."
      aside={
        <GoLink go={teamTarget(team, 'report', { window, vs })} className="text-accent-text">
          Match report <ArrowRight aria-hidden className="inline size-3.5" />
        </GoLink>
      }
    >
      <ol className="grid h-full gap-3 @2xl:grid-cols-3">
        {keys.map((x, i) => (
          <li
            key={x.k}
            data-tone={x.tone}
            className="relative isolate flex flex-col overflow-hidden rounded-md bg-raised p-4"
          >
            <span
              aria-hidden
              className="absolute top-0 right-0 -z-10 block h-24 w-3/5 [&>img]:absolute [&>img]:inset-0 [&>img]:size-full [&>img]:object-cover [&>img]:object-[50%_20%] [&>img+img]:object-contain [&:has(>img)]:fade-r [&>svg]:absolute [&>svg]:top-4 [&>svg]:right-4 [&>svg]:size-14"
            >
              {x.art}
            </span>
            <span
              aria-hidden
              className="flex h-20 items-center font-label text-answer font-bold text-brand"
            >
              {i + 1}
            </span>
            <h3 className="text-section leading-6 font-bold text-balance">{x.title}</h3>
            <div
              {...tipOn(shareCard(x.title, x.share, { unit: x.unit }))}
              tabIndex={0}
              className="mt-2 rounded-xs focus-visible:outline-2 focus-visible:outline-ring"
            >
              <ShareFigure share={x.share} />
              <ShareBar share={x.share} className="mt-2" />
            </div>
            <p className="mt-2 mb-3 text-label text-muted-foreground">{withCounts(x.why)}</p>
            <p className="mt-auto border-t border-foreground/25 pt-3 font-semibold text-pretty">
              {withCounts(x.plan)}
            </p>
          </li>
        ))}
      </ol>
    </Block>
  )
}
