import { useState } from 'react'
import { MapView } from '@/components/map/map-view'
import { AbilityIcon } from '@/components/shared/icons'
import { Note } from '@/components/shared/layout'
import { PlaceList } from '@/components/shared/place-list'
import { Share } from '@/components/shared/share'
import { placeAt } from '@/lib/game/callouts'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { counterId, counterPoints } from './matchup-data'
import type { MatchupCounter } from './matchup-data'

// Their most used defence spots on the map, each with the attack casts that land near it.
export function Meetings({ map, hits }: { map: string; hits: MatchupCounter[] }) {
  const [hover, setHover] = useState<string>()
  return (
    <div className="grid items-start gap-(--g) lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <MapView
        map={map}
        points={counterPoints(hits)}
        unit="rounds"
        quiet
        hover={hover}
        onHover={setHover}
      />
      {hits.length === 0 ? (
        <Note>
          None of their most used defence spots here has 8 or more of our attack casts near it.
        </Note>
      ) : (
        <div>
          {hits.map((c) => {
            const at = cellToUv(c.spot_cell)
            return (
              <div key={counterId(c)} className="border-b border-border py-2 last:border-0">
                <PlaceList
                  unit="rounds"
                  active={hover}
                  onHover={setHover}
                  rows={[
                    {
                      id: counterId(c),
                      name: `${abilityTitle(c.ability)} at ${placeAt(map, at.u, at.v)}`,
                      side: 'defender',
                      share: c.hit,
                      icon: <AbilityIcon ability={c.ability} size={26} />,
                    },
                  ]}
                />
                <ul className="flex flex-wrap gap-x-4 gap-y-1 pl-11 text-label text-muted-foreground">
                  {c.clear_with.map((n) => (
                    <li key={n.ability} className="flex items-center gap-1.5">
                      <AbilityIcon ability={n.ability} size={16} />
                      {abilityTitle(n.ability)} <Share share={n.count} unit="casts" />
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
