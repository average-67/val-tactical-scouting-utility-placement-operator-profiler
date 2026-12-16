import { useState } from 'react'
import type { BuyRecord, OverviewOut } from '@/api/generated'
import { BuyResultsBlock } from '@/components/overview/buy-results'
import { BarList } from '@/components/shared/bars'
import { Block, Grid2, KpiStrip, Verdict } from '@/components/shared/layout'
import { useTop } from '@/hooks/use-top'
import type { Line } from '@/components/shared/layout'
import { publishedTotals, strongestMap } from '@/lib/stats/totals'
import { MapImage } from '@/components/shared/map-image'
import { RateText } from '@/components/shared/rate'
import { Kpi } from '@/components/shared/viz'
import { BUY, mapTitle } from '@/lib/text/format'
import { percent, solid } from '@/lib/stats/rate'

const credits = (b: BuyRecord) =>
  b.loadout_from === null
    ? 'first round of each half'
    : b.loadout_below === null
      ? `${b.loadout_from.toLocaleString('en')}+ credits`
      : `${b.loadout_from.toLocaleString('en')}–${b.loadout_below.toLocaleString('en')} credits`

export function Strongest({ o }: { o: OverviewOut }) {
  const best = strongestMap(o.maps)
  if (!best) return null
  return (
    <>
      <strong className="font-semibold text-foreground">Strongest on {mapTitle(best.map)}.</strong>{' '}
      Rounds won: <RateText rate={best.rounds} />.
    </>
  )
}

export function Body({ o, subject }: { o: OverviewOut; subject?: { slug: string; tag: string } }) {
  const [hl, setHl] = useState<string>()
  const maps = o.maps
  const best = strongestMap(maps)
  const worst = maps
    .filter((m) => solid(m.rounds) && percent(m.rounds) <= 45)
    .sort((a, b) => percent(a.rounds) - percent(b.rounds))[0]
  const buy = (k: string) => o.economy.find((b) => b.buy === k)
  const [eco, pistol, full] = [buy('eco'), buy('pistol'), buy('full')]
  const lines: Line[] = []
  if (worst)
    lines.push({
      lead: `Weakest on ${mapTitle(worst.map)}.`,
      rest: (
        <>
          Rounds won: <RateText rate={worst.rounds} />.
        </>
      ),
    })
  if (pistol && solid(pistol.won) && Math.abs(percent(pistol.won) - 50) >= 10)
    lines.push({
      lead: percent(pistol.won) > 50 ? 'Strong in pistol rounds.' : 'Weak in pistol rounds.',
      rest: (
        <>
          <RateText rate={pistol.won} /> won.
        </>
      ),
    })
  if (eco && solid(eco.won) && percent(eco.won) >= 35)
    lines.push({
      lead: 'Dangerous on eco rounds.',
      rest: (
        <>
          <RateText rate={eco.won} /> won.
        </>
      ),
    })
  const shown = useTop(maps, 10)
  const totals = publishedTotals(maps, o.scope.played)
  const focus = worst ?? best ?? maps[0]
  return (
    <>
      <Verdict
        lines={lines}
        empty={
          best
            ? 'No other map or buy stands out in this window.'
            : 'No map stands out: every map is within 5 points of an even split, or has too few rounds.'
        }
        image={
          focus && (
            <MapImage
              map={focus.map}
              width={400}
              height={88}
              className="h-full w-full rounded-none bg-transparent"
            />
          )
        }
      />
      <KpiStrip>
        {o.record && <Kpi label="Series won" rate={o.record} />}
        <Kpi
          label={`Maps won${totals.maps.suffix}`}
          rate={totals.maps.rate}
          note={totals.maps.note}
        />
        <Kpi
          label={`Rounds won${totals.rounds.suffix}`}
          rate={totals.rounds.rate}
          note={totals.rounds.note}
        />
        {pistol && <Kpi label="Pistol rounds won" rate={pistol.won} />}
      </KpiStrip>
      <Grid2>
        <Block
          title="Which maps win rounds?"
          sub="Share of rounds won per map, most played first; the tick marks an even split (50%)"
        >
          <BarList
            hl={hl}
            onHover={setHl}
            refName="even split"
            items={maps.map((m) => ({
              key: m.map,
              label: mapTitle(m.map),
              icon: <MapImage map={m.map} width={44} height={20} />,
              rate: m.rounds,
              ref: 50,
            }))}
          />
        </Block>
        <Block
          title="Which buys win rounds?"
          sub="Buy decided by loadout value at the end of the buy phase; the tick marks an even split (50%)"
        >
          <BarList
            refName="even split"
            items={o.economy.map((b) => ({
              key: b.buy,
              label: BUY[b.buy] ?? b.buy,
              rate: b.won,
              ref: 50,
              hint: `${credits(b)}. `,
            }))}
          />
          {full && (
            <p className="mt-4 text-label text-faint">
              Loadouts: {o.economy.map((b) => `${BUY[b.buy]} ${credits(b)}`).join(', ')}
            </p>
          )}
        </Block>
      </Grid2>
      <BuyResultsBlock o={o} subject={subject} />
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
              <tr
                key={m.map}
                onMouseEnter={() => setHl(m.map)}
                onMouseLeave={() => setHl(undefined)}
                className="row-live h-9 border-b border-border"
              >
                <td>
                  <span className="flex items-center gap-2.5">
                    <MapImage map={m.map} />
                    {mapTitle(m.map)}
                  </span>
                </td>
                <td className="text-right">
                  <RateText rate={m.maps} />
                </td>
                <td className="text-right">
                  <RateText rate={m.rounds} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.toggle}
      </section>
    </>
  )
}
