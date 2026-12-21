import type { AbilityRow } from '@/api/generated'
import { CastIcon } from '@/components/shared/icons'
import { Seg } from '@/components/shared/layout'
import { PickTiles } from '@/components/shared/pick-tiles'
import { usePick } from '@/hooks/use-pick'
import { CLS_OPTIONS, UtilityClass } from '@/hooks/utility-view'
import { abilityTitle } from '@/lib/map/layer'
import { isSmall, percentOf } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import type { UtilityView } from './utility-data'

// The rest of an ability's numbers, one hover away: who, when and how much before the round starts.
const about = (r: AbilityRow) =>
  [
    `${capitalise(r.agent)}'s ${abilityTitle(r.ability).toLowerCase()}: ${r.rounds.count} of ${r.rounds.total} rounds (${percentOf(r.rounds)}%)`,
    r.top_player && `mostly ${r.top_player}`,
    r.median_t !== null &&
      `usually ${Math.round(r.median_t)} s in (${r.timed.count} of ${r.timed.total} casts timed)`,
    r.buy_phase.total > 0 && `${r.buy_phase.count} of ${r.buy_phase.total} casts in the buy phase`,
  ]
    .filter(Boolean)
    .join(', ')

// The abilities as pictures: pick a kind, then one ability to see only its spots.
export function AbilityPicker({ v }: { v: UtilityView }) {
  const { toggle, setPick } = usePick('ability')
  const onKind = (k: UtilityClass) => {
    v.setCls(k)
    if (v.ability) void setPick(undefined)
  }
  const kinds = CLS_OPTIONS.filter(
    ([k]) => k === UtilityClass.all || v.rowsAll.some((r) => r.cls === k),
  )
  return (
    <>
      <Seg label="Kind" value={v.shown} options={kinds} onChange={onKind} />
      <div className="mt-3">
        <PickTiles
          label="Abilities"
          value={v.ability}
          onPick={toggle}
          onHover={v.setHover}
          tiles={v.visible.map((r) => ({
            key: r.ability,
            name: abilityTitle(r.ability),
            image: <CastIcon agent={capitalise(r.agent)} ability={r.ability} size={32} />,
            note: `${r.rounds.count} of ${r.rounds.total}${isSmall(r.rounds) ? '' : ` (${percentOf(r.rounds)}%)`}`,
            fill: percentOf(r.rounds),
            tip: about(r),
          }))}
        />
      </div>
    </>
  )
}
