import { Side, Weapon } from '@/api/generated'
import { MapCrop } from '@/components/map/map-crop'
import { CastIcon } from '@/components/shared/pictures/icons'
import { MapArt, MapImage } from '@/components/shared/pictures/map-image'
import type { KeyCard } from '@/components/start/key-tiles'
import { weaponImage } from '@/lib/game/val-assets'
import type { PlanKey } from '@/lib/report/keys'
import { capitalise } from '@/lib/text/format'

const artOf = ({ map, agent, ability, at }: PlanKey) =>
  at?.length ? (
    <MapCrop
      map={map}
      points={at.map(({ u, v, count }, i) => ({
        id: String(i),
        u,
        v,
        weight: count,
        side: Side.defender,
        label: '',
        ...(ability ? { agent: capitalise(agent!), ability } : { weapon: Weapon.operator }),
      }))}
    />
  ) : (
    <MapArt map={map} />
  )

const nextArtOf = ({ then, agent, ability }: PlanKey) =>
  then ? (
    <MapImage map={then} width={64} height={40} className="rounded-sm object-cover" />
  ) : ability ? (
    <CastIcon agent={capitalise(agent!)} ability={ability} size={40} />
  ) : (
    <img src={weaponImage(Weapon.operator)} alt="" className="wide w-16" />
  )

export const keyCards = (keys: PlanKey[]): KeyCard[] =>
  keys.map((x) => ({ ...x, art: artOf(x), nextArt: nextArtOf(x) }))
