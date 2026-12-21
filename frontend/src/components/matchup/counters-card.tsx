import { useState } from 'react'
import type { MatchupOut } from '@/api/generated'
import { AbilityIcon } from '@/components/shared/icons'
import { Note, Seg } from '@/components/shared/layout'
import { Hint } from '@/components/shared/hint'
import { MapImage } from '@/components/shared/map-image'
import { MapView } from '@/components/map/map-view'
import { Share } from '@/components/shared/share'
import { useTop } from '@/hooks/use-top'
import { unmatchedNote } from '@/lib/text/matchup-text'
import { mapTitle } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Card } from '@/components/ui/card'
import { counterId, counterPoints, shownOf } from './matchup-data'
import type { MatchupCounter } from './matchup-data'

type CountersCardProps = {
  counters: MatchupOut['counters']
  hits: MatchupCounter[]
  hitMaps: string[]
  them: string
  us: string
}

export function CountersCard({ counters, hits, hitMaps, them, us }: CountersCardProps) {
  const [pickedMap, setPickedMap] = useState<string>()
  const [hover, setHover] = useState<string>()
  const [pin, setPin] = useState<string>()
  const shownMap = shownOf(pickedMap, hitMaps)
  const unmatched = unmatchedNote(counters.length - hits.length, counters.length)
  const rows = useTop(
    hits.filter((c) => (!shownMap || c.map === shownMap) && (!pin || counterId(c) === pin)),
    10,
  )
  return (
    <Card asChild className="mt-(--g) overflow-x-auto shadow-1 p-(--g)">
      <section>
        <h2 className="text-base font-bold">
          <Hint
            side="right"
            tip={`${them}'s most used defence spots, and what ${us} casts within 8 m of each on attack`}
          >{`Where ${us} already plays into ${them}`}</Hint>
        </h2>
        {hitMaps.length > 1 && (
          <div className="mt-3">
            <Seg
              label="Map"
              value={shownMap ?? ''}
              options={hitMaps.map((m) => [m, mapTitle(m)] as const)}
              onChange={(m) => {
                setPickedMap(m)
                setPin(undefined)
              }}
            />
          </div>
        )}
        {shownMap && (
          <div className="mt-4 max-w-[520px]">
            <MapView
              map={shownMap}
              points={counterPoints(hits.filter((c) => c.map === shownMap))}
              unit="rounds"
              defaultMode="icons"
              hover={hover}
              onHover={setHover}
              selected={pin}
              onSelect={setPin}
            />
          </div>
        )}
        {hits.length === 0 ? (
          <Note>
            None of their most used defence spots has 8 or more of our attack casts near it.
          </Note>
        ) : (
          <Table className="mt-3 min-w-[520px]">
            <TableHeader>
              <TableRow>
                <TableHead>Map</TableHead>
                <TableHead>Their defence spot</TableHead>
                <TableHead>Our attack casts near it</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.rows.map((c) => (
                <CounterRow
                  key={`${c.map}${c.spot_cell}${c.ability}`}
                  c={c}
                  active={hover === counterId(c) || pin === counterId(c)}
                  onHover={setHover}
                  onPin={() => setPin(pin === counterId(c) ? undefined : counterId(c))}
                />
              ))}
            </TableBody>
          </Table>
        )}
        {rows.toggle}
        {unmatched && <p className="mt-3 text-label text-faint">{unmatched}</p>}
      </section>
    </Card>
  )
}

type CounterRowProps = {
  c: MatchupCounter
  active: boolean
  onHover: (id?: string) => void
  onPin: () => void
}

function CounterRow({ c, active, onHover, onPin }: CounterRowProps) {
  return (
    <TableRow
      onMouseEnter={() => onHover(counterId(c))}
      onMouseLeave={() => onHover(undefined)}
      onClick={onPin}
      className={`row-live cursor-pointer align-middle ${active ? 'bg-accent' : ''}`}
    >
      <TableCell className="h-10">
        <span className="flex items-center gap-2.5">
          <MapImage map={c.map} />
          {mapTitle(c.map)}
        </span>
      </TableCell>
      <TableCell>
        <span className="flex items-center gap-2">
          <AbilityIcon ability={c.ability} />
          {abilityTitle(c.ability)}: <Share share={c.hit} unit="rounds" percent />
        </span>
      </TableCell>
      <TableCell className="py-1.5">
        <ul className="space-y-1">
          {c.clear_with.map((n) => (
            <li key={n.ability} className="flex items-center gap-2 text-muted-foreground">
              <AbilityIcon ability={n.ability} size={18} />
              {abilityTitle(n.ability)} <Share share={n.count} unit="casts" percent compact />
              <span className="xn">casts</span>
            </li>
          ))}
        </ul>
      </TableCell>
    </TableRow>
  )
}
