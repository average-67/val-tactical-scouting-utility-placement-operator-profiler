import type { Share } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { APP } from '@/lib/game/app'
import type { GlyphName } from '@/lib/game/glyphs'
import { ENOUGH, scoreOf, useTally } from '@/lib/forecast/score'
import { pct } from '@/lib/stats/shapes'

const verdict = (you: Share, us: Share) =>
  you.total === 0
    ? 'Name one to start the score.'
    : you.total < ENOUGH
      ? `Too early for a winner: ${ENOUGH - you.total} more to go.`
      : you.count > us.count
        ? 'You read them better than our forecast.'
        : you.count === us.count
          ? 'Level with our forecast.'
          : 'Our forecast reads them better.'

type ScoreTileProps = { team: string; mark: GlyphName }

/** You against our forecast, one name each, over every series called so far. */
export function ScoreTile({ team, mark }: ScoreTileProps) {
  const { you, us } = scoreOf(
    useTally((s) => s.calls),
    `${team}|`,
  )
  return (
    <Block
      mark={mark}
      title={`You against ${APP.name}`}
      lead="One name each for every step."
      sub="Our name comes from earlier series only. The score grows from series to series until you close the page."
    >
      <div role="status" className="grid gap-4">
        {(
          [
            ['You', you, 'bg-brand'],
            [APP.name, us, 'bg-foreground/60'],
          ] as const
        ).map(([who, share, fill]) => (
          <div key={who}>
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{who}</span>
              <span className="font-label text-2xl leading-7 font-bold tabular-nums">
                {share.total ? `${share.count}/${share.total}` : '–'}
              </span>
            </p>
            <span
              aria-hidden
              className="mt-1.5 block h-2 overflow-hidden rounded-full bg-foreground/15"
            >
              <span
                className={`block h-full rounded-full transition-[width] duration-500 ${fill}`}
                style={{ width: `${share.total ? pct(share) : 0}%` }}
              />
            </span>
          </div>
        ))}
        <p className="text-muted-foreground">{verdict(you, us)}</p>
      </div>
    </Block>
  )
}
