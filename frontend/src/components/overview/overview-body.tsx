import { useState } from 'react'
import type { OverviewOut } from '@/api/generated'
import { BuyKind } from '@/api/generated'
import { BuyResultsBlock } from '@/components/overview/buy-results'
import { BuyMix, FILL } from '@/components/overview/buy-mix'
import { BarList } from '@/components/shared/bars'
import { Block, Grid2, Verdict } from '@/components/shared/layout'
import { useTop } from '@/hooks/use-top'
import type { Line } from '@/components/shared/layout'
import { strongestMap } from '@/lib/stats/totals'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { BUY, mapTitle } from '@/lib/text/format'
import { percentOf, solid } from '@/lib/stats/shapes'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Card } from '@/components/ui/card'

type BodyProps = { o: OverviewOut }

export function Body({ o }: BodyProps) {
  const [hl, setHl] = useState<string>()
  const maps = o.maps
  const best = strongestMap(maps)
  const worst = maps
    .filter((m) => solid(m.rounds) && percentOf(m.rounds) <= 45)
    .sort((a, b) => percentOf(a.rounds) - percentOf(b.rounds))[0]
  const buy = (k: string) => o.economy.find((b) => b.buy === k)
  const [eco, pistol] = [buy(BuyKind.eco), buy(BuyKind.pistol)]
  const lines: Line[] = []
  const mapLine = (m: NonNullable<typeof best>) => (
    <>
      {mapTitle(m.map)}: <Share share={m.rounds} unit="rounds" percent />
    </>
  )
  if (best || worst)
    lines.push({
      lead: [
        best && `Strongest on ${mapTitle(best.map)}`,
        worst && `${best ? 'weakest' : 'Weakest'} on ${mapTitle(worst.map)}`,
      ]
        .filter(Boolean)
        .join(', ')
        .concat('.'),
      rest: (
        <>
          Rounds won on {best && mapLine(best)}
          {best && worst && '; '}
          {worst && mapLine(worst)}.
        </>
      ),
    })
  if (pistol && solid(pistol.won) && Math.abs(percentOf(pistol.won) - 50) >= 10)
    lines.push({
      lead: percentOf(pistol.won) > 50 ? 'Strong in pistol rounds.' : 'Weak in pistol rounds.',
      rest: (
        <>
          <Share share={pistol.won} unit="rounds" percent /> won.
        </>
      ),
    })
  if (eco && solid(eco.won) && percentOf(eco.won) >= 35)
    lines.push({
      lead: 'Dangerous on eco rounds.',
      rest: (
        <>
          <Share share={eco.won} unit="rounds" percent /> won.
        </>
      ),
    })
  const shown = useTop(maps, 10)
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
              share: m.rounds,
              ref: 50,
            }))}
          />
        </Block>
        <Block
          title="Which buys win rounds?"
          sub="Buy decided by loadout value at the end of the buy phase; the tick marks an even split (50%)."
        >
          <BuyMix economy={o.economy} />
          <BarList
            refName="even split"
            items={o.economy.map((b, i) => ({
              key: b.buy,
              icon: <span aria-hidden className={`size-2 shrink-0 rounded-full ${FILL[i % 4]}`} />,
              label: BUY[b.buy] ?? b.buy,
              share: b.won,
              ref: 50,
            }))}
          />
        </Block>
      </Grid2>
      <BuyResultsBlock o={o} />
      <Card asChild className="relative mt-(--g) overflow-x-auto shadow-1 p-(--g)">
        <section>
          <h2 className="text-section font-semibold">Map pool in detail</h2>
          <Table className="mt-3 min-w-[480px]">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-3">Map</TableHead>
                <TableHead className="text-center">Maps won</TableHead>
                <TableHead className="text-center">Rounds won</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.rows.map((m) => (
                <TableRow
                  key={m.map}
                  onMouseEnter={() => setHl(m.map)}
                  onMouseLeave={() => setHl(undefined)}
                  className="row-live h-16"
                >
                  <TableCell className="pl-3">
                    <span className="flex items-center gap-2.5">
                      <MapImage map={m.map} width={112} height={48} />
                      {mapTitle(m.map)}
                    </span>
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    <Share share={m.maps} unit="maps" percent />
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    <Share share={m.rounds} unit="rounds" percent />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {shown.toggle}
        </section>
      </Card>
    </>
  )
}
