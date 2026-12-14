import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/page-search'
import { useState } from 'react'
import { useOverview } from '@/api/generated'
import type { BuyRecord, OverviewOut } from '@/api/generated'
import { BarList, Block, Grid2, KpiStrip, useTop, Verdict } from '@/components/scout/dash'
import type { Line } from '@/components/scout/dash'
import { publishedTotals } from '@/components/scout/totals'
import { MapImage } from '@/components/scout/map-image'
import { RateText } from '@/components/scout/rate'
import { PageHead, scopeOf, Status } from '@/components/scout/page-head'
import { Kpi } from '@/components/scout/viz'
import { BUY, mapTitle } from '@/lib/format'
import { percent, solid } from '@/lib/rate'
import { ok } from '@/lib/api'

export const Route = createFileRoute('/teams/$team/overview')({ validateSearch: pageSearch('window'), component: Overview })

const credits = (b: BuyRecord) =>
  b.loadout_from === null ? 'first round of each half' : b.loadout_below === null ? `${b.loadout_from.toLocaleString('en')}+ credits` : `${b.loadout_from.toLocaleString('en')}–${b.loadout_below.toLocaleString('en')} credits`

function Overview() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const q = useOverview(team, { window })
  const o = ok(q.data)
  return (
    <>
      <PageHead art={false} scope={scopeOf(q.data)} filters={[]} />
      <Status pending={q.isPending} res={q.data} />
      {o && <Body o={o} />}
    </>
  )
}

export function Body({ o }: { o: OverviewOut }) {
  const [hl, setHl] = useState<string>()
  const maps = o.maps
  const best = maps.filter((m) => solid(m.rounds) && percent(m.rounds) >= 55).sort((a, b) => percent(b.rounds) - percent(a.rounds))[0]
  const worst = maps.filter((m) => solid(m.rounds) && percent(m.rounds) <= 45).sort((a, b) => percent(a.rounds) - percent(b.rounds))[0]
  const buy = (k: string) => o.economy.find((b) => b.buy === k)
  const [eco, pistol, full] = [buy('eco'), buy('pistol'), buy('full')]
  const lines: Line[] = []
  if (best) lines.push({ lead: `Strongest on ${mapTitle(best.map)}.`, rest: <>Rounds won: <RateText rate={best.rounds} />.</> })
  if (worst) lines.push({ lead: `Weakest on ${mapTitle(worst.map)}.`, rest: <>Rounds won: <RateText rate={worst.rounds} />.</> })
  if (pistol && solid(pistol.won) && Math.abs(percent(pistol.won) - 50) >= 10)
    lines.push({ lead: percent(pistol.won) > 50 ? 'Strong in pistol rounds.' : 'Weak in pistol rounds.', rest: <><RateText rate={pistol.won} /> won.</> })
  if (eco && solid(eco.won) && percent(eco.won) >= 35) lines.push({ lead: 'Dangerous on eco rounds.', rest: <><RateText rate={eco.won} /> won.</> })
  const shown = useTop(maps, 10)
  const totals = publishedTotals(maps, o.scope.maps)
  const mapsWon = totals.maps.rate
  const roundsWon = totals.rounds.rate
  // the floor hides some maps' counts; the totals cover the rest and say which maps they leave out, and how many maps that is
  const hidden = maps.filter((m) => m.maps.hidden)
  const left = o.scope.maps - mapsWon.n
  const leftOut = hidden.length > 0 ? `Leaves out ${hidden.map((m) => mapTitle(m.map)).join(' and ')}${left > 0 ? ` (${left} of ${o.scope.maps} maps)` : ''}: the privacy floor hides their counts` : undefined
  const focus = best ?? maps[0]
  return (
    <>
      <Verdict
        lines={lines}
        empty="No map stands out: every map is within 5 points of an even split, or has too few rounds."
        image={focus && <MapImage map={focus.map} width={400} height={88} className="h-full w-full rounded-none bg-transparent" />}
      />
      <KpiStrip>
        {o.record && <Kpi label="Series won" rate={o.record} />}
        <Kpi label={hidden.length ? 'Maps won, published maps' : 'Maps won'} rate={mapsWon} note={leftOut} />
        <Kpi label={hidden.length ? 'Rounds won, published maps' : 'Rounds won'} rate={roundsWon} note={leftOut} />
        {pistol && <Kpi label="Pistol rounds won" rate={pistol.won} />}
      </KpiStrip>
      <Grid2>
        <Block title="Which maps win rounds?" sub="Share of rounds won per map, most played first; the tick marks an even split (50%)">
          <BarList
            hl={hl}
            onHover={setHl}
            refName="even split"
            items={maps.map((m) => ({ key: m.map, label: mapTitle(m.map), icon: <MapImage map={m.map} width={44} height={20} />, rate: m.rounds, ref: 50 }))}
          />
        </Block>
        <Block title="Which buys win rounds?" sub="Buy decided by loadout value at the end of the buy phase; the tick marks an even split (50%)">
          <BarList
            refName="even split"
            items={o.economy.map((b) => ({ key: b.buy, label: BUY[b.buy] ?? b.buy, rate: b.won, ref: 50, hint: `${credits(b)}. ` }))}
          />
          {full && <p className="mt-4 text-label text-faint">Loadouts: {o.economy.map((b) => `${BUY[b.buy]} ${credits(b)}`).join(', ')}</p>}
        </Block>
      </Grid2>
      <section className="mt-4 overflow-x-auto rounded-lg border border-border bg-card shadow-1 p-5">
        <h2 className="text-section font-semibold">Map pool in detail</h2>
        <table className="mt-3 w-full min-w-[480px] border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Map</th>
              <th className="py-1.5 text-right font-medium">Maps won</th>
              <th className="py-1.5 text-right font-medium">Rounds won</th>
            </tr>
          </thead>
          <tbody>
            {shown.rows.map((m) => (
              <tr key={m.map} onMouseEnter={() => setHl(m.map)} onMouseLeave={() => setHl(undefined)} className="row-live h-9 border-b border-border">
                <td>
                  <span className="flex items-center gap-2.5">
                    <MapImage map={m.map} />
                    {mapTitle(m.map)}
                  </span>
                </td>
                <td className="text-right"><RateText rate={m.maps} /></td>
                <td className="text-right"><RateText rate={m.rounds} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.toggle}
      </section>
    </>
  )
}
