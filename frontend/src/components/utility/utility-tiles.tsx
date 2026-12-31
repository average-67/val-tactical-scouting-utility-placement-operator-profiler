import type { AbilityRow } from '@/api/generated'
import { CastIcon } from '@/components/shared/pictures/icons'
import { Select } from '@/components/filters/select'
import { PickTiles } from '@/components/shared/cards/pick-tiles'
import { usePick } from '@/hooks/address/use-pick'
import { CLS_OPTIONS, UtilityClass } from '@/hooks/data/utility-view'
import { abilityTitle } from '@/lib/map/layer'
import { xOfN } from '@/lib/stats/shapes'
import { shareCard, shareRow } from '@/lib/stats/tip-cards'
import { capitalise } from '@/lib/text/format'
import type { UtilityView } from './utility-data'

const about = (r: AbilityRow) =>
  shareCard(`${capitalise(r.agent)}'s ${abilityTitle(r.ability).toLowerCase()}`, r.rounds, {
    unit: 'rounds',
    rows: [
      ...(r.buy_phase.count > 0
        ? [shareRow('Cast in buy phase', r.buy_phase, { unit: 'casts' })]
        : []),
      ...(r.median_s === null
        ? []
        : [
            {
              name: r.buy_phase.count > 0 ? 'The others, usually at' : 'Usually at',
              value: `${Math.round(r.median_s)} s`,
              note: xOfN(r.timed, 'casts'),
            },
          ]),
    ],
  })

type AbilityPickerProps = { v: UtilityView; none?: boolean }

export function AbilityPicker({ v, none }: AbilityPickerProps) {
  const { toggle } = usePick('ability')
  const kinds = CLS_OPTIONS.filter(
    ([k]) => k === UtilityClass.all || v.rowsAll.some((r) => r.cls === k),
  )
  return (
    <>
      <Select
        label="Kind"
        value={none ? '' : v.shown}
        options={kinds.map(([value, label]) => ({ value, label }))}
        onChange={(k) => v.pickKind(k as UtilityClass)}
        idle="None"
        required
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
