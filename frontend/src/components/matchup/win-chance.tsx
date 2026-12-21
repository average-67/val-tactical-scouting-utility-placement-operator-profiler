import type { WinEstimate } from '@/api/generated'
import { Verdict } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { useTeamList } from '@/hooks/use-teams'
import { percentOf } from '@/lib/stats/shapes'
import { chancePercent } from '@/lib/text/history-text'
import { HoldsUp } from '@/components/shared/holds-up'

type WinChanceProps = { w: WinEstimate; team: string; opponent: string }

const CLOSE = 5 // points of maps won between two records that read as even

const better = ([a, b]: { who: string; won: number }[]) =>
  Math.abs(a.won - b.won) < CLOSE
    ? `${a.who} and ${b.who} win about as many of their maps.`
    : `${a.won > b.won ? a.who : b.who} wins more of its maps.`

// Estimated from each team's own maps in every window, not from their meetings.
export function WinChance({ w, team, opponent }: WinChanceProps) {
  const { name } = useTeamList()
  const records = [team, opponent].flatMap((slug) => {
    const r = w.records[slug]
    return r ? [{ slug, r }] : []
  })
  return (
    <Verdict
      line={{
        lead: w.ready
          ? better(records.map(({ slug, r }) => ({ who: name(slug), won: percentOf(r) })))
          : `Not enough maps to say how ${name(team)} would do against ${name(opponent)}.`,
        rest: (
          <>
            {records.map(({ slug, r }, i) => (
              <span key={slug}>
                {i > 0 && ', '}
                {name(slug)} won <Share share={r} unit="maps" percent={w.ready} />
              </span>
            ))}
            {w.ready
              ? `. Counting who they played, ${name(team)} wins a map between them about ${chancePercent(w.chance)} of the time. `
              : '. Each team needs 10. '}
            <HoldsUp row={w.accuracy ?? undefined} unit="maps" />
          </>
        ),
      }}
      empty=""
    />
  )
}
