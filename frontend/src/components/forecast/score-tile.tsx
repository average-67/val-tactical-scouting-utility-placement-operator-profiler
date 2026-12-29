import type { Share } from '@/api/generated'
import { ShareBar } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { APP } from '@/lib/game/app'
import type { GlyphName } from '@/lib/game/glyphs'
import { ENOUGH, scoreOf, useTally } from '@/lib/forecast/score'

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

type ScoreTileProps = { team: string; mark: GlyphName; anyOrder: string }

/** You against our forecast, one name each, over every series called so far. */
export function ScoreTile({ team, mark, anyOrder }: ScoreTileProps) {
  const { you, us, any } = scoreOf(
    useTally((s) => s.calls),
    `${team}|`,
  )
  return (
    <Block
      mark={mark}
      title={`You against ${APP.name}`}
      lead="One name each for every step."
      sub={`Our name comes from earlier series only. ${anyOrder} The score grows from series to series until you close the page.`}
    >
      <div role="status" className="grid gap-4">
        {(
          [
            ['You', you, any?.you, 'bg-chart-1'],
            [APP.name, us, any?.us, 'bg-chart-2'],
          ] as const
        ).map(([who, share, loose, fill]) => (
          <div key={who}>
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{who}</span>
              <span className="font-label text-2xl leading-7 font-bold tabular-nums">
                {share.total ? `${share.count}/${share.total}` : '—'}
              </span>
            </p>
            <ShareBar share={share} fill={fill} className="mt-1.5" />
            {loose && (
              <p className="mt-1 text-label text-muted-foreground">
                {loose.count}/{loose.total} in any order
              </p>
            )}
          </div>
        ))}
        <p className="text-muted-foreground">{verdict(you, us)}</p>
      </div>
    </Block>
  )
}
