import type { MatchupOut } from '@/api/generated'
import { HabitMark } from '@/components/habits/habit-board'
import { SideName } from '@/components/shared/icons'
import { Block, Seg } from '@/components/shared/layout'
import { PairBars } from '@/components/shared/bars'
import { MapImage } from '@/components/shared/map-image'
import { EmptyState } from '@/components/shared/section'
import { useLinks } from '@/hooks/use-links'
import { useChoice, usePickMap } from '@/hooks/use-pick'
import { habitName, habitUnit } from '@/lib/stats/habits'
import { mapTitle } from '@/lib/text/format'
import { Holders } from './holders'
import { DifferenceMap } from './difference-map'
import { SideBySide } from './side-by-side'
import { Meetings } from './meetings'
import { sideMapOf, SIDES } from './matchup-data'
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
      <div className="[--label:12.5rem]">
        <PairBars
          names={[them, us]}
          items={habits.map((h) => ({
            key: `${h.key}${h.side}`,
            label: habitName(h),
            icon: <HabitMark of={h.key} />,
            unit: habitUnit(h.key),
            a: h.team,
            b: h.opponent,
          }))}
        />
      </div>
    </Block>
  )
}

type MapsFavourProps = Names & {
  team: string
  opponent: string
  m: MatchupOut
  pairs: MapPair[]
}

export function MapsFavourBlock({ team, opponent, m, pairs, them, us }: MapsFavourProps) {
  const links = useLinks()
  return (
    <Block
      mark="pin"
      title="Which maps favour whom?"
      lead="Longer bar: they win more of their rounds there."
      sub="Rounds won out of rounds played on the map, most played first."
    >
      <div className="[--label:calc(5rem+6rem*var(--fs,1))]">
        <PairBars
          names={[them, us]}
          items={pairs.map(({ map, t, o }) => ({
            key: map,
            name: mapTitle(map),
            label: <span className="text-lg font-semibold">{mapTitle(map)}</span>,
            icon: <MapImage map={map} width={72} height={36} />,
            link: links.map(map),
            a: t.rounds,
            b: o?.rounds ?? { count: 0, total: 0 },
          }))}
        />
      </div>
      {(m.team.operator?.main_holder || m.opponent.operator?.main_holder) && (
        <Holders m={m} teams={[team, opponent]} />
      )}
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
      title={`Where does utility go on ${mapTitle(map)}?`}
      lead="Pick a map, then what to compare."
      sub={`Side by side: the most repeated spots of each team, on one size scale. Who casts more: the gap between the two teams, any ability. Where they meet: ${them}'s most used defence spots with ${us}'s attack casts within 8 m.`}
      controls={
        <>
          {(missing || sideMaps.length > 1) && (
            <Seg
              label="Map"
              value={map}
              options={sideMaps.map((x) => [x, mapTitle(x)] as const)}
              onChange={pickMap}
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
