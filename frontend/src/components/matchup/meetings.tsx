import { useState } from 'react'
import { MapView } from '@/components/map/map-view'
import { GoLink } from '@/components/shared/layout/go'
import { AbilityIcon } from '@/components/shared/pictures/icons'
import { Note } from '@/components/shared/layout/block'
import { PlaceList } from '@/components/shared/cards/place-list'
import { Share } from '@/components/shared/charts/share'
import { useLinks } from '@/hooks/address/use-links'
import { placeAt } from '@/lib/game/callouts'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { counterId, counterPoints } from './matchup-data'
import type { MatchupCounter } from './matchup-data'

type MeetingsProps = { team: string; opponent: string; map: string; hits: MatchupCounter[] }

export function Meetings({ team, opponent, map, hits }: MeetingsProps) {
  const [hover, setHover] = useState<string>()
  const theirs = useLinks(team)
  const ours = useLinks(opponent)
  return (
    <div className="grid items-start gap-(--g) @3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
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
                      link: theirs.ability(c.ability, map),
                      icon: <AbilityIcon ability={c.ability} size={24} />,
                    },
                  ]}
                />
                <ul className="flex flex-wrap gap-x-4 gap-y-1 pl-11 text-label text-muted-foreground">
                  {c.clear_with.map((n) => (
                    <li key={n.ability} className="flex items-center gap-1.5">
                      <AbilityIcon ability={n.ability} size={16} />
                      <GoLink go={ours.ability(n.ability, map)}>
                        {abilityTitle(n.ability)}
                      </GoLink>{' '}
                      <Share share={n.count} unit="casts" percent />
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
