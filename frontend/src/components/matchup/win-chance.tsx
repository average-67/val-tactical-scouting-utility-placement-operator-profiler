import { AccuracyKind, type WinEstimate } from '@/api/generated'
import { Verdict } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useTeamList } from '@/hooks/use-teams'
import { percentOf } from '@/lib/stats/shapes'
import { HoldsUp } from '@/components/shared/holds-up'

type WinChanceProps = { w: WinEstimate; team: string; opponent: string }

const CLOSE = 15 // percentage points of maps won

const better = ([a, b]: { who: string; won: number }[]) =>
  Math.abs(a.won - b.won) < CLOSE
    ? `${a.who} and ${b.who} win about as many of their maps.`
    : `${a.won > b.won ? a.who : b.who} wins more of its maps.`

export function WinChance({ w, team, opponent }: WinChanceProps) {
  const { name } = useTeamList()
  const { pending, row } = useAccuracyRows()
  const ready = w.kind === AccuracyKind.win_estimate
  const records = [team, opponent].flatMap((slug) => {
    const r = w.records[slug]
    return r ? [{ slug, r }] : []
  })
  return (
    <Verdict
      line={{
        lead: ready
          ? better(records.map(({ slug, r }) => ({ who: name(slug), won: percentOf(r) })))
          : `Not enough maps to say how ${name(team)} would do against ${name(opponent)}.`,
        rest: (
          <>
            {records.map(({ slug, r }, i) => (
              <span key={slug}>
                {i > 0 && ', '}
                {name(slug)} won <Share share={r} unit="maps" percent={ready} />
              </span>
            ))}
            , over all games
            {ready
              ? `. Counting who they played, ${name(team)} wins a map between them about ${w.chance}% of the time. `
              : '. Each team needs 10. '}
            {!pending && <HoldsUp row={row(w.kind)} unit="maps" />}
          </>
        ),
      }}
      empty=""
    />
  )
}
