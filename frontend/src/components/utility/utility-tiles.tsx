import type { AbilityRow } from '@/api/generated'
import { CastIcon } from '@/components/shared/icons'
import { Select } from '@/components/filters/select'
import { PickTiles } from '@/components/shared/pick-tiles'
import { usePick } from '@/hooks/use-pick'
import { CLS_OPTIONS, UtilityClass } from '@/hooks/utility-view'
import { abilityTitle } from '@/lib/map/layer'
import { shareCard, shareRow } from '@/lib/stats/tip-cards'
import { capitalise } from '@/lib/text/format'
import type { UtilityView } from './utility-data'

const about = (r: AbilityRow) =>
  shareCard(`${capitalise(r.agent)}'s ${abilityTitle(r.ability).toLowerCase()}`, r.rounds, {
    unit: 'rounds',
    rows: [
      ...(r.top_player ? [{ name: 'Mostly', value: r.top_player }] : []),
      ...(r.median_s === null
        ? []
        : [
            { name: 'Usually at', value: `${Math.round(r.median_s)} s` },
            shareRow('Casts timed', r.timed, { unit: 'casts' }),
          ]),
      ...(r.buy_phase.total > 0
        ? [shareRow('Cast in buy phase', r.buy_phase, { unit: 'casts' })]
        : []),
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
