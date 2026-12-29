import type { AbilityRow } from '@/api/generated'
import { CastIcon } from '@/components/shared/icons'
import { Seg } from '@/components/shared/layout'
import { PickTiles } from '@/components/shared/pick-tiles'
import { usePick } from '@/hooks/use-pick'
import { CLS_OPTIONS, UtilityClass } from '@/hooks/utility-view'
import { abilityTitle } from '@/lib/map/layer'
import { xOfN } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import type { UtilityView } from './utility-data'

const about = (r: AbilityRow) =>
  tip(
    `${capitalise(r.agent)}'s ${abilityTitle(r.ability).toLowerCase()}`,
    gamesLine(r.rounds, 'rounds'),
    r.top_player && `Mostly ${r.top_player}`,
    r.median_s !== null &&
      `Usually ${Math.round(r.median_s)} s in (${xOfN(r.timed, 'casts')} timed)`,
    r.buy_phase.total > 0 && `In the buy phase: ${gamesLine(r.buy_phase, 'casts')}`,
  )

type AbilityPickerProps = { v: UtilityView; none?: boolean }

export function AbilityPicker({ v, none }: AbilityPickerProps) {
  const { toggle } = usePick('ability')
  const kinds = CLS_OPTIONS.filter(
    ([k]) => k === UtilityClass.all || v.rowsAll.some((r) => r.cls === k),
  )
  return (
    <>
      <Seg
        label="Kind"
        value={(none ? '' : v.shown) as UtilityClass}
        options={kinds}
        onChange={v.pickKind}
      />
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
            share: r.rounds,
            tip: about(r),
          }))}
        />
      </div>
    </>
  )
}
