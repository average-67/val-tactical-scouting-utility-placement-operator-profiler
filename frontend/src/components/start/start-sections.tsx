import { TileGrid } from '@/components/start/feature-tile'
import {
  BriefTile,
  HabitsTile,
  EconomyTile,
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
      <BriefTile />
      <PlayersTile />
      <EconomyTile />
      <HabitsTile />
      <VetoTile />
      <SpotsTile />
      <MatchupTile />
    </TileGrid>
  )
}
