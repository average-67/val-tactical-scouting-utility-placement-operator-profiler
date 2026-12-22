import { MapImage } from '@/components/shared/map-image'
import type { GameItem } from '@/lib/text/game-items'

/** One map in GamesBoard: its picture and the score, or its place in the series when the list has no map. */
export const GameTile = ({ g }: { g: GameItem }) =>
  g.map ? (
    <span className="relative flex">
      <MapImage map={g.map} width={76} height={26} className="rounded-none" />
      <span className="absolute inset-0 grid place-items-center bg-black/35 font-label font-bold text-white">
        {g.score}
      </span>
    </span>
  ) : (
    <span className="block px-2 py-1">{g.label}</span>
  )
