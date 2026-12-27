import { useState } from 'react'
import type { MatchupOut } from '@/api/generated'
import { Block, Seg } from '@/components/shared/layout'
import { PairBars } from '@/components/shared/bars'
import { MapImage } from '@/components/shared/map-image'
import { mapTitle } from '@/lib/text/format'
import { Holders } from './holders'
import { DifferenceMap } from './difference-map'
import { SideBySide } from './side-by-side'
import { Meetings } from './meetings'
import { habitLabel, sideMapOf } from './matchup-data'
import type { MapPair, MatchupCounter, MatchupHabit } from './matchup-data'

type Names = { them: string; us: string }

type HabitsBlockProps = Names & { habits: MatchupHabit[] }

export function HabitsBlock({ habits, them, us }: HabitsBlockProps) {
  return (
    <Block
      mark="crosshair"
      title="How do their habits compare?"
      sub="All maps, share of each habit's rounds."
      lead="Longer bar: they do it in more rounds."
    >
      <PairBars
        names={[them, us]}
        items={habits.map((h) => ({
          key: `${h.key}${h.side}`,
          label: habitLabel(h),
          a: h.team,
          b: h.opponent,
        }))}
      />
    </Block>
  )
}

type MapsFavourProps = Names & { m: MatchupOut; pairs: MapPair[] }

export function MapsFavourBlock({ m, pairs, them, us }: MapsFavourProps) {
  return (
    <Block
      mark="pin"
      title="Which maps favour whom?"
      lead="Longer bar: they win more of their rounds there."
      sub="Rounds won out of rounds played on the map, most played first."
    >
      <PairBars
        names={[them, us]}
        items={pairs.map(({ map, t, o }) => ({
          key: map,
          label: mapTitle(map),
          icon: <MapImage map={map} width={44} height={20} />,
          a: t.rounds,
          b: o?.rounds ?? { count: 0, total: 0 },
        }))}
      />
      {(m.team.operator?.main_holder || m.opponent.operator?.main_holder) && (
        <Holders m={m} names={[them, us]} />
      )}
    </Block>
  )
}

const Layer = { both: 'both', gap: 'gap', meet: 'meet' } as const
type Layer = (typeof Layer)[keyof typeof Layer]

type UtilityMapsProps = Names & {
  team: string
  opponent: string
  window?: string
  counters: MatchupCounter[]
  sideMaps: string[]
  chosen?: string
}

export function UtilityMaps({
  team,
  opponent,
  window,
  counters,
  sideMaps,
  chosen,
  them,
  us,
}: UtilityMapsProps) {
  const hits = counters.filter((c) => c.clear_with.length > 0)
  const hitMaps = [...new Set(hits.map((c) => c.map))]
  const [picked, setPicked] = useState<string>()
  const [layer, setLayer] = useState<Layer>(Layer.both)
  const map = sideMapOf(picked ?? chosen, sideMaps, hitMaps)
  if (!map) return null
  const pair = { team, opponent, map, window, names: [them, us] as [string, string] }
  return (
    <Block
      mark="smoke"
      title={`Where does utility go on ${mapTitle(map)}?`}
      lead="Pick a map, then what to compare."
      sub={`Side by side: the most repeated spots of each team, on one size scale. Who casts more: the gap between the two teams, any ability. Where they meet: ${them}'s most used defence spots with ${us}'s attack casts within 8 m.`}
    >
      <div className="flex flex-wrap gap-2">
        {sideMaps.length > 1 && (
          <Seg
            label="Map"
            value={map}
            options={sideMaps.map((x) => [x, mapTitle(x)] as const)}
            onChange={setPicked}
          />
        )}
        <Seg
          label="Show"
          value={layer}
          options={[
            [Layer.both, 'Side by side'],
            [Layer.gap, 'Who casts more'],
            [Layer.meet, 'Where they meet'],
          ]}
          onChange={setLayer}
        />
      </div>
      <div className="mt-4">
        {layer === Layer.both && <SideBySide {...pair} />}
        {layer === Layer.gap && <DifferenceMap key={map} {...pair} />}
        {layer === Layer.meet && (
          <Meetings key={map} map={map} hits={hits.filter((c) => c.map === map)} />
        )}
      </div>
    </Block>
  )
}
