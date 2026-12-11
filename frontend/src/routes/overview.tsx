import { createFileRoute } from '@tanstack/react-router'
import { useOverview } from '@/api/generated'
import type { BuyRecord, MapRecord, OverviewOut } from '@/api/generated'
import { MapImage } from '@/components/scout/map-image'
import { RateBar, RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'
import { mapTitle } from '@/lib/format'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/overview')({ component: Overview })

const BUY: Record<string, string> = { pistol: 'Pistol rounds', eco: 'Eco', half: 'Half buy', full: 'Full buy' }
const credits = (b: BuyRecord) =>
  b.loadout_from === null ? 'first round of each half' : b.loadout_below === null ? `${b.loadout_from.toLocaleString('en')}+ credits` : `${b.loadout_from.toLocaleString('en')}–${b.loadout_below.toLocaleString('en')} credits`

function Overview() {
  const { team, window } = Route.useSearch()
  const q = useOverview(team, { window })
  const o = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead games={o?.maps_played} />
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {o && <Body o={o} />}
    </>
  )
}

function Body({ o }: { o: OverviewOut }) {
  const maps = o.maps
  const best = maps.filter((m) => solid(m.rounds) && percent(m.rounds) >= 55).sort((a, b) => percent(b.rounds) - percent(a.rounds))[0]
  const worst = maps.filter((m) => solid(m.rounds) && percent(m.rounds) <= 45).sort((a, b) => percent(a.rounds) - percent(b.rounds))[0]
  const eco = o.economy.find((b) => b.buy === 'eco')
  const pistol = o.economy.find((b) => b.buy === 'pistol')
  const verdicts: { lead: string; rest: React.ReactNode }[] = []
  if (best) verdicts.push({ lead: `Strongest on ${mapTitle(best.map)}.`, rest: <>Rounds won: <RateText rate={best.rounds} />.</> })
  if (worst) verdicts.push({ lead: `Weakest on ${mapTitle(worst.map)}.`, rest: <>Rounds won: <RateText rate={worst.rounds} />.</> })
  if (solid(pistol?.won) && Math.abs(percent(pistol.won) - 50) >= 10)
    verdicts.push({ lead: percent(pistol.won) > 50 ? 'Strong in pistol rounds.' : 'Weak in pistol rounds.', rest: <><RateText rate={pistol.won} /> won.</> })
  if (solid(eco?.won) && percent(eco.won) >= 35) verdicts.push({ lead: 'Dangerous on eco rounds.', rest: <><RateText rate={eco.won} /> won.</> })
  return (
    <>
      <p className="mt-5 border-y border-border py-3 text-muted-foreground">
        Won {o.record ? <RateText rate={o.record} className="[&>span:first-child]:text-foreground" /> : 'no series'} · {o.maps_played} maps · {o.rounds} rounds analysed
      </p>

      {verdicts.length > 0 && (
        <Section title="What stands out">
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

      <Section title="Map pool" sub="Most played first; rounds won is the steadier read when maps are few">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Map</th>
              <th className="py-1.5 text-right font-medium">Maps won</th>
              <th className="py-1.5 text-right font-medium">Rounds won</th>
            </tr>
          </thead>
          <tbody>
            {maps.map((m) => (
              <MapRow key={m.map} m={m} />
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Round win rate by buy" sub="Buy decided by loadout value at the end of the buy phase">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Buy</th>
              <th className="py-1.5 font-medium">Loadout</th>
              <th className="py-1.5 text-right font-medium">Rounds won</th>
            </tr>
          </thead>
          <tbody>
            {o.economy.map((b) => (
              <tr key={b.buy} className="h-9 border-b border-border hover:bg-accent">
                <td className="font-medium">{BUY[b.buy] ?? b.buy}</td>
                <td className="text-muted-foreground">{credits(b)}</td>
                <td className="text-right">
                  <RateBar rate={b.won} />
                  <RateText rate={b.won} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  )
}

function MapRow({ m }: { m: MapRecord }) {
  return (
    <tr className="h-9 border-b border-border hover:bg-accent">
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
        <RateBar rate={m.rounds} />
        <RateText rate={m.rounds} />
      </td>
    </tr>
  )
}
