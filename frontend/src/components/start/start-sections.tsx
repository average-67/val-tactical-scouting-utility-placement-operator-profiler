import { TileGrid } from '@/components/start/feature-tile'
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
