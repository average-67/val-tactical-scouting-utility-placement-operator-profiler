import { VetoWho } from '@/api/generated'
import { Select } from '@/components/filters/select'
import { habitFill } from '@/components/habits/call-art'
import { HabitMark } from '@/components/habits/habit-board'
import { SideName } from '@/components/shared/pictures/icons'
import { Block, Seg } from '@/components/shared/layout/block'
import { PairBars } from '@/components/shared/charts/bars'
import { MapImage } from '@/components/shared/pictures/map-image'
import { EmptyState } from '@/components/shared/layout/section'
import { useTop } from '@/components/shared/layout/use-top'
import { useLinks } from '@/hooks/address/use-links'
import { useChoice, usePickMap } from '@/hooks/address/use-pick'
import { habitName, habitUnit } from '@/lib/stats/habits'
import { live } from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'
import { POOL, type SeriesMap } from '@/lib/veto/room'
import { DifferenceMap } from './difference-map'
import { SideBySide } from './side-by-side'
import { Meetings } from './meetings'
import { sideMapOf, SIDES } from './matchup-data'
import type { MapPair, MatchupCounter, MatchupHabit } from './matchup-data'

type Names = { them: string; us: string }

type HabitsBlockProps = Names & { habits: MatchupHabit[] }

export function HabitsBlock({ habits, them, us }: HabitsBlockProps) {
  const known = habits.filter((h) => live(h.team) || live(h.opponent))
  if (known.length === 0) return null
  return (
    <Block
      mark="crosshair"
      title="Habits"
      sub="All maps, share of each habit's rounds."
      lead="Longer bar: they do it in more rounds."
    >
      <div className="[--label:12.5rem]">
        <PairBars
          names={[them, us]}
          items={known.map((h) => ({
            key: `${h.key}${h.side}`,
            label: habitName(h),
            icon: <HabitMark of={h.key} />,
            fill: habitFill(h.key),
            unit: habitUnit(h.key),
            a: h.team,
            b: h.opponent,
          }))}
        />
      </div>
    </Block>
  )
}

type MapsFavourProps = Names & { pairs: MapPair[]; series: SeriesMap[] }

export function MapsFavourBlock({ pairs, series, them, us }: MapsFavourProps) {
  const links = useLinks()
  const { rows, toggle } = useTop('matchup maps', pairs, POOL)
  const picked = { [VetoWho.team]: `${them} picks it`, [VetoWho.opponent]: `${us} picks it` }
  const noteOn = (map: string) => {
    const s = series.find((x) => x.map === map)
    return s && `Map ${s.place}, ${s.who === VetoWho.both ? 'decider' : picked[s.who]}`
  }
  return (
    <Block
      mark="pin"
      title="Rounds won by map"
      lead="Longer bar: they win more of their rounds there."
      sub="Rounds won out of rounds played on the map. The maps in the pool come first."
    >
      <div>
        <PairBars
          names={[them, us]}
          items={rows.map(({ map, t, o }) => ({
            key: map,
            label: mapTitle(map),
            icon: <MapImage map={map} width={48} height={24} />,
            note: noteOn(map),
            link: links.map(map),
            a: t.rounds,
            b: o?.rounds ?? { count: 0, total: 0 },
          }))}
        />
      </div>
      {toggle}
    </Block>
  )
}

const Layer = { both: 'both', gap: 'gap', meet: 'meet' } as const
const LAYERS = [
  [Layer.both, 'Side by side'],
  [Layer.gap, 'Who casts more'],
  [Layer.meet, 'Where they meet'],
] as const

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
  const pickMap = usePickMap()
  const [layer, setLayer] = useChoice('show', LAYERS)
  const [side, setSide] = useChoice('side', SIDES, 'defender')
  const missing = !!chosen && sideMaps.length > 0 && !sideMaps.includes(chosen)
  const map = missing ? chosen : sideMapOf(chosen, sideMaps, hitMaps)
  if (!map) return null
  const pair = { team, opponent, map, window, names: [them, us] as [string, string] }
  return (
    <Block
      mark="smoke"
      title={`Utility on ${mapTitle(map)}`}
      lead="Choose a map, then what to compare."
      sub={`Side by side: the most repeated spots of each team, on one size scale. Who casts more: the gap between the two teams, any ability. Where they meet: ${them}'s most used defence spots with ${us}'s attack casts within 8 m.`}
      controls={
        <>
          {(missing || sideMaps.length > 1) && (
            <Select
              label="Map"
              value={map}
              options={sideMaps.map((x) => ({ value: x, label: mapTitle(x) }))}
              onChange={pickMap}
              required
            />
          )}
          <Seg label="Show" value={layer} options={LAYERS} onChange={setLayer} />
          {!missing && layer === Layer.gap && (
            <Seg
              label="Side"
              value={side}
              options={SIDES.map(([v]) => [v, <SideName key={v} side={v} />] as const)}
              onChange={setSide}
            />
          )}
        </>
      }
    >
      {missing ? (
        <EmptyState
          what={`Not both teams played ${mapTitle(map)}`}
          why={`No maps of both ${them} and ${us} on ${mapTitle(map)} with these filters.`}
        />
      ) : (
        <>
          {layer === Layer.both && <SideBySide {...pair} />}
          {layer === Layer.gap && <DifferenceMap key={map} side={side} {...pair} />}
          {layer === Layer.meet && (
            <Meetings
              key={map}
              team={team}
              opponent={opponent}
              map={map}
              hits={hits.filter((c) => c.map === map)}
            />
          )}
        </>
      )}
    </Block>
  )
}
