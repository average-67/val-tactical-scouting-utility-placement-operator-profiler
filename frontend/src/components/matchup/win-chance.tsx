import { useReference, useWinChance } from '@/api/generated'
import type { WinEstimate } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Block } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import { useTeamList } from '@/hooks/use-teams'
import { errorOf, ok } from '@/lib/query/api'
import { bandKey, bandLabel, chancePercent } from '@/lib/text/history-text'
import { Skeleton } from '@/components/ui/skeleton'

type RecordsProps = { w: WinEstimate; team: string; opponent: string }

function Records({ w, team, opponent }: RecordsProps) {
  const { name } = useTeamList()
  return (
    <ul className="mt-3 grid gap-1">
      {[team, opponent].map((slug) => {
        const r = w.records[slug]
        return (
          r && (
            <li key={slug}>
              {name(slug)} won{' '}
              {w.ready ? (
                <RateText rate={r} />
              ) : (
                <span className="xn">
                  {r.x}/{r.n} maps
                </span>
              )}
            </li>
          )
        )
      })}
    </ul>
  )
}

type AnswerProps = { w: WinEstimate; team: string; opponent: string }

function Answer({ w, team, opponent }: AnswerProps) {
  const { name } = useTeamList()
  const band = ok(useReference().data)?.win_bands?.find((x) => x.band === bandKey(w.band))
  const [a, b] = [w.records[team], w.records[opponent]]
  if (!w.ready)
    return (
      <p className="font-medium">
        Not enough maps to say how {name(team)} would do against {name(opponent)}. Each team needs
        10 maps.
      </p>
    )
  return (
    <>
      <p className="text-base font-medium">
        {name(team)} would win about {chancePercent(w.chance)} of maps against {name(opponent)}
        {a && b && `, from ${a.x}/${a.n} and ${b.x}/${b.n} maps`}.
      </p>
      {band && (
        <p className="mt-1 text-muted-foreground">
          Teams rated {bandLabel(w.band)} won <RateText rate={band.rate} /> in the latest season.
        </p>
      )}
    </>
  )
}

type WinChanceProps = { team: string; opponent: string }

export function WinChance({ team, opponent }: WinChanceProps) {
  const q = useWinChance(team, { opponent })
  const w = ok(q.data)
  const err = errorOf(q.data)
  return (
    <Block
      title="Chance on one map"
      sub="Estimated from both teams' maps in every window. It is the chance on one map, with no home side."
    >
      {q.isPending && <Skeleton role="status" aria-label="Loading" className="h-20" />}
      {err && <ErrorNotice code={err.code} params={err.params} />}
      {w && (
        <>
          <Answer w={w} team={team} opponent={opponent} />
          <Records w={w} team={team} opponent={opponent} />
        </>
      )}
    </Block>
  )
}
