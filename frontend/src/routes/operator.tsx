import { createFileRoute } from '@tanstack/react-router'
import { useOperator, useOperatorTiming } from '@/api/generated'
import type { OperatorOut, Rate, TimingWindow } from '@/api/generated'
import { MapImage } from '@/components/scout/map-image'
import { CellDots, Minimap } from '@/components/scout/minimap'
import { MapSelect } from '@/components/scout/pickers'
import { RateBar, RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'
import { mapTitle } from '@/lib/format'
import { cells } from '@/lib/layer'
import { solid } from '@/lib/rate'

export const Route = createFileRoute('/operator')({ component: Operator })

const BUY = { pistol: 'Pistol rounds', eco: 'Eco', half: 'Half buy', full: 'Full buy' } as const
const STANCE = { forward: 'Forward', held_back: 'Held back', none: 'No position' } as const

/** Clearly above (1) or below (-1) the other rate: Wilson ranges do not overlap. */
function apart(a: Rate, b: Rate): 1 | 0 | -1 {
  if (!solid(a) || !solid(b) || a.low === null || a.high === null || b.low === null || b.high === null) return 0
  return a.low > b.high ? 1 : a.high < b.low ? -1 : 0
}

function Operator() {
  const { team, window, map } = Route.useSearch()
  const q = useOperator(team, { window })
  const o = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead />
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {o && <Body o={o} />}
      {o && <Timing team={team} window={window} map={map ?? o.by_map[0]?.map} />}
    </>
  )
}

function Body({ o }: { o: OperatorOut }) {
  const verdicts: { lead: string; rest: React.ReactNode }[] = []
  if (o.main_holder && (solid(o.hold.attacker) || solid(o.hold.defender)) && o.hold.attacker.x + o.hold.defender.x > 0)
    verdicts.push({
      lead: `${o.main_holder} holds the Operator.`,
      rest: <>On defence <RateText rate={o.hold.defender} />, on attack <RateText rate={o.hold.attacker} />.</>,
    })
  const w = apart(o.won_with, o.won_without)
  if (w !== 0)
    verdicts.push({
      lead: w > 0 ? 'They win more with the Operator.' : 'They win less with the Operator.',
      rest: <>With <RateText rate={o.won_with} />, without <RateText rate={o.won_without} />.</>,
    })
  const d = apart(o.opening_duels, o.league_opening_duels)
  if (d !== 0)
    verdicts.push({
      lead: d > 0 ? 'Their Operator wins more opening duels than the league.' : 'Their Operator wins fewer opening duels than the league.',
      rest: <><RateText rate={o.opening_duels} /> against <RateText rate={o.league_opening_duels} />.</>,
    })
  return (
    <>
      {verdicts.length > 0 && (
        <Section title="Plan for">
          <ol className="border-t border-border">
            {verdicts.map((v) => (
              <li key={v.lead} className="border-b border-border py-2.5 text-muted-foreground">
                <b className="mr-1.5 font-semibold text-foreground">{v.lead}</b>
                {v.rest}
              </li>
            ))}
          </ol>
        </Section>
      )}

      <Section title="When they hold it" sub="Rounds where a player held an Operator at the end of the buy phase">
        <div className="grid grid-cols-2 items-start gap-x-12 gap-y-8">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">By side</th>
                <th className="py-1.5 text-right font-medium">Rounds held</th>
              </tr>
            </thead>
            <tbody>
              {(['attacker', 'defender'] as const).map((s) => (
                <tr key={s} className="h-9 border-b border-border">
                  <td>
                    <span className="flex items-center gap-2">
                      <span className={`size-2 rounded-full ${s === 'attacker' ? 'bg-side-1' : 'bg-side-2'}`} />
                      {s === 'attacker' ? 'Attack' : 'Defence'}
                    </span>
                  </td>
                  <td className="text-right">
                    <RateBar rate={o.hold[s]} />
                    <RateText rate={o.hold[s]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">By buy</th>
                <th className="py-1.5 text-right font-medium">Rounds held</th>
              </tr>
            </thead>
            <tbody>
              {(Object.keys(BUY) as (keyof typeof BUY)[]).flatMap((b) => {
                const r = o.by_buy[b]
                return r
                  ? [
                      <tr key={b} className="h-9 border-b border-border">
                        <td>{BUY[b]}</td>
                        <td className="text-right">
                          <RateBar rate={r} />
                          <RateText rate={r} />
                        </td>
                      </tr>,
                    ]
                  : []
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Who and how it pays" sub="Main holder, hand-offs, mid-round pickups and results">
        <dl className="grid grid-cols-[minmax(0,260px)_1fr] border-t border-border">
          {(
            [
              ['Main holder', o.main_holder ?? 'Nobody'],
              ['Maps where it changed hands', <RateText key="c" rate={o.changes_hands} />],
              ['Rounds with a mid-round pickup', <RateText key="p" rate={o.pickups} />],
              ['Rounds won with the Operator', <RateText key="w" rate={o.won_with} />],
              ['Rounds won without it', <RateText key="n" rate={o.won_without} />],
              ['Opening duels won by the holder', <RateText key="d" rate={o.opening_duels} />],
              ['Same for the league', <RateText key="l" rate={o.league_opening_duels} />],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="flex h-9 items-center border-b border-border text-muted-foreground">{k}</dt>
              <dd className="flex h-9 items-center border-b border-border">{v}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="By map" sub="Rounds with an Operator held, most rounds first">
        <table className="w-full border-collapse">
          <tbody>
            {o.by_map.map((m) => (
              <tr key={m.map} className="h-9 border-b border-border hover:bg-accent">
                <td>
                  <span className="flex items-center gap-2.5">
                    <MapImage map={m.map} />
                    {mapTitle(m.map)}
                  </span>
                </td>
                <td className="text-right">
                  <RateBar rate={m.hold} />
                  <RateText rate={m.hold} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  )
}

function Timing({ team, window, map }: { team: string; window?: string; map?: string }) {
  const q = useOperatorTiming(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const t = q.data?.status === 200 ? q.data.data : undefined
  return (
    <Section title="Where the Operator stands" sub="Holder positions in the first 100 s of the round, and how far forward the defence Operator stands in each time window">
      <div className="mb-4 flex">
        <MapSelect required fallback={map} />
      </div>
      {!map && <p className="text-muted-foreground">Choose a map.</p>}
      {q.data && q.data.status !== 200 && <p className="text-muted-foreground">No Operator positions on this map in this window.</p>}
      {t && map && (
        <div className="flex flex-wrap items-start gap-8">
          <Minimap map={map} size={460}>
            <CellDots cells={cells(t.layer)} />
          </Minimap>
          <div className="min-w-[320px] flex-1">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border text-left text-label text-muted-foreground">
                  <th className="py-1.5 font-medium">After the buy phase</th>
                  <th className="py-1.5 font-medium">Defence stance</th>
                  <th className="py-1.5 text-right font-medium">Holder forward</th>
                </tr>
              </thead>
              <tbody>
                {t.windows.map((w: TimingWindow) => (
                  <tr key={w.start_s} className="h-9 border-b border-border">
                    <td>
                      {w.start_s}–{w.end_s} s
                    </td>
                    <td className={w.rate.thin ? 'text-faint' : 'font-medium'}>{w.rate.thin ? '—' : STANCE[w.stance]}</td>
                    <td className="text-right">
                      <RateText rate={w.rate} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-label text-faint">
              Forward: the holder stood past the nearest plant site toward the attackers in more than half of the rounds. Dots: red attack, teal defence; cells with 8 or more positions.
            </p>
          </div>
        </div>
      )}
    </Section>
  )
}
