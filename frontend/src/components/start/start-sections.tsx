import type { ReferenceOut } from '@/api/generated'
import { RateText } from '@/components/shared/rate'
import { TileGrid } from '@/components/start/feature-tile'
import { HeldStrip } from '@/components/start/start-blocks'
import {
  BriefTile,
  CounterTile,
  HabitsTile,
  MapsTile,
  MatchupTile,
  OperatorTile,
  PlayersTile,
  SpotsTile,
  UtilityTile,
  VetoTile,
} from '@/components/start/start-tiles'
import { habitNotes } from '@/lib/stats/habits'
import { HELD_LABEL, heldNote, heldNotes, heldRate, heldRows } from '@/lib/stats/start-cards'

export function ToolTiles() {
  return (
    <TileGrid>
      <OperatorTile />
      <UtilityTile />
      <CounterTile />
      <BriefTile />
      <PlayersTile />
      <MapsTile />
      <HabitsTile />
      <VetoTile />
      <SpotsTile />
      <MatchupTile />
    </TileGrid>
  )
}

type HeldSectionProps = { r: ReferenceOut }

export function HeldSection({ r }: HeldSectionProps) {
  const held = heldNotes(r.tests)
  const total = habitNotes(r.tests).length
  if (total === 0) return null
  return (
    <HeldStrip
      items={[
        {
          key: 'habits',
          label: 'Habits that held up in later maps',
          ours: (
            <span className="xn">
              {held.length}/{total} habits
            </span>
          ),
        },
        ...heldRows(r.evaluation).map((e) => ({
          key: e.kind,
          label: HELD_LABEL[e.kind] ?? e.kind,
          ours: <RateText rate={heldRate(e, e.hit)} />,
          league: <RateText rate={heldRate(e, e.league)} />,
        })),
      ]}
      note={heldNote(held)}
    />
  )
}
