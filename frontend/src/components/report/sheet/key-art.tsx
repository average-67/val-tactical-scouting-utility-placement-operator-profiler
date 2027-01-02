import { Weapon } from '@/api/generated'
import { AbilityIcon } from '@/components/shared/pictures/icons'
import type { KeyCard } from '@/components/start/key-tiles'
import { weaponImage } from '@/lib/game/val-assets'
import type { PlanKey } from '@/lib/report/keys'
import { MapArt } from './sheet-model'

const artOf = ({ map, ability, operator }: PlanKey) => (
  <>
    <MapArt map={map} />
    {ability && (
      <span className="absolute top-1/2 right-3 grid -translate-y-1/2 bg-black/80 p-1">
        <AbilityIcon ability={ability} size={32} className="bg-white!" />
      </span>
    )}
    {operator && <img src={weaponImage(Weapon.operator)} alt="" />}
  </>
)

export const keyCards = (keys: PlanKey[]): KeyCard[] => keys.map((x) => ({ ...x, art: artOf(x) }))
