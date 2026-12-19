import { useState } from 'react'
import { Unit } from '@/api/generated'
import type { MatchupOut } from '@/api/generated'
import { Block, KpiStrip, Seg, Verdict } from '@/components/shared/layout'
import { PairBars } from '@/components/shared/bars'
import { MapImage } from '@/components/shared/map-image'
import { Kpi } from '@/components/shared/viz'
import { mapTitle } from '@/lib/text/format'
import { makeRate } from '@/lib/stats/rate'
import { Holders } from './holders'
import { SideBySide } from './side-by-side'
import { habitLabel, habitLines, sideMapOf } from './matchup-data'
import type { MapPair, MatchupHabit } from './matchup-data'

type Names = { them: string; us: string }

type MatchupVerdictProps = Names & { diffs: MatchupHabit[]; edge?: MapPair }

export function MatchupVerdict({ diffs, edge, them, us }: MatchupVerdictProps) {
  return (
    <Verdict
      lines={habitLines(diffs, them, us)}
      empty="No clear difference in habits that also carries to later games."
      image={
        edge && (
          <MapImage
            map={edge.map}
            width={400}
            height={88}
            className="h-full w-full rounded-none bg-transparent"
          />
        )
      }
    />
  )
}

type MatchupKpisProps = Names & { kpis: MatchupHabit[] }

export function MatchupKpis({ kpis, them, us }: MatchupKpisProps) {
  return (
    <KpiStrip>
      {kpis.map((h) => (
        <Kpi
          key={`${h.key}${h.side}`}
          label={`${habitLabel(h)}: ${them}`}
          rate={h.team}
          league={h.opponent}
          baseline={us}
        />
      ))}
    </KpiStrip>
  )
}

type HabitsBlockProps = Names & { habits: MatchupHabit[] }

export function HabitsBlock({ habits, them, us }: HabitsBlockProps) {
  return (
    <Block
      title="How do their habits compare?"
      sub={`${them} against ${us}, all maps, share of each habit's rounds`}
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
    <Block title="Which maps favour whom?" sub="Rounds won in the window on each map">
      <PairBars
        names={[them, us]}
        items={pairs.map(({ map, t, o }) => ({
          key: map,
          label: mapTitle(map),
          icon: <MapImage map={map} width={44} height={20} />,
          a: t.rounds,
          b: o?.rounds ?? makeRate(0, 0, Unit.rounds),
        }))}
      />
      {(m.team.operator?.main_holder || m.opponent.operator?.main_holder) && (
        <Holders m={m} names={[them, us]} />
      )}
    </Block>
  )
}

type SideSectionProps = Names & {
  team: string
  opponent: string
  window?: string
  sideMaps: string[]
  hitMaps: string[]
}

export function SideSection({
  team,
  opponent,
  window,
  sideMaps,
  hitMaps,
  them,
  us,
}: SideSectionProps) {
  const [picked, setPicked] = useState<string>()
  const sideMap = sideMapOf(picked, sideMaps, hitMaps)
  if (!sideMap) return null
  return (
    <SideBySide team={team} opponent={opponent} map={sideMap} window={window} names={[them, us]}>
      {sideMaps.length > 1 && (
        <Seg
          label="Map for both teams"
          value={sideMap}
          options={sideMaps.map((x) => [x, mapTitle(x)] as const)}
          onChange={setPicked}
        />
      )}
    </SideBySide>
  )
}
