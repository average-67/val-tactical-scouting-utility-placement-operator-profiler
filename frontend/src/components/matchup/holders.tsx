import type { MatchupOut } from '@/api/generated'
import { PlayerName, TeamName } from '@/components/shared/names'
import { Share } from '@/components/shared/share'
import { live } from '@/lib/stats/shapes'

type HoldersProps = { m: MatchupOut; teams: [string, string] }

export function Holders({ m, teams }: HoldersProps) {
  const sides = [m.team.operator, m.opponent.operator]
    .map((o, i) => ({ who: o?.main_holder ?? '', team: teams[i], hold: o?.hold }))
    .filter((x) => x.who)
  const shown = sides.filter((x) => x.hold && live(x.hold))
  const unshown = sides.filter((x) => !shown.includes(x))
  return (
    <p className="mt-4 border-t border-border pt-3 text-muted-foreground">
      Operator holders:{' '}
      {sides.map((x, i) => (
        <span key={x.team}>
          {i > 0 && ' and '}
          <PlayerName name={x.who} of={x.team} /> (<TeamName slug={x.team} />)
        </span>
      ))}
      .{' '}
      {shown.map((x, i) => (
        <span key={x.team}>
          {i > 0 && '; '}
          <PlayerName name={x.who} of={x.team} /> holds it in{' '}
          {x.hold && <Share share={x.hold} unit="rounds" percent />}
        </span>
      ))}
      {shown.length > 0 && '. '}
      {unshown.length > 0 && (
        <>
          Too few rounds to give a share
          {shown.length > 0 &&
            unshown.map((x, i) => (
              <span key={x.team}>
                {i > 0 ? ' and ' : ' for '}
                <PlayerName name={x.who} of={x.team} />
              </span>
            ))}
          .
        </>
      )}
    </p>
  )
}
