import { MapSide } from '@/components/map/use-map-view'
import { spotKeep } from '@/components/spots/spots-data'
import { Verdict } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { EmptyState } from '@/components/shared/section'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import { ROLE_OPTIONS } from '@/hooks/utility-view'
import { headlineSpot, noCellWhy, utilityLines } from './utility-data'
import type { Removal, UtilityView } from './utility-data'
import type { Field } from '@/components/filters/filter-panel'

type ViewProps = { v: UtilityView }

type NoAbilityProps = ViewProps & { map: string; remove: Removal[] }

export function NoAbility({ v, map, remove }: NoAbilityProps) {
  const { ability, rowsAll, base, drawn, againstName } = v
  const noCell = !!ability && !rowsAll.some((r) => r.ability === ability)
  return (
    <EmptyState
      what={noCell ? `No ${abilityTitle(ability)} cell to draw` : 'No ability for these filters'}
      why={
        noCell
          ? noCellWhy({ ability, hasRow: false, drawn, againstName })
          : `${base.length}/${rowsAll.length} abilities on ${mapTitle(map)} match every filter above.`
      }
      remove={remove}
    />
  )
}

export function UtilityVerdict({ v }: ViewProps) {
  const { rows, allowed, map, spotsOut, side = MapSide.both, agent, player, ability } = v
  const kept = (spotsOut?.spots ?? []).filter(spotKeep({ side, agent, player, ability }))
  const spot = headlineSpot(rows, kept)
  return (
    <Verdict
      line={
        spot && map
          ? {
              lead: `Expect ${capitalise(spot.agent)}'s ${abilityTitle(spot.ability).toLowerCase()} at ${spot.callout} on ${sideWord(spot.side)}.`,
              rest: (
                <>
                  <Share share={spot.rounds} unit="rounds" percent /> with {capitalise(spot.agent)},
                  the league <Share share={spot.league} unit="rounds" percent />.
                </>
              ),
            }
          : utilityLines(v.lines.filter((l) => allowed.has(l.row.ability)))[0]
      }
      empty="No ability here is placed often enough to name a favourite."
    />
  )
}

const pinned = <T extends string>(
  key: string,
  label: string,
  options: readonly (readonly [T, string])[],
  value: T,
  set: (v: T) => void,
): Field => ({
  key,
  label,
  any: 'All',
  pin: true,
  choices: options.slice(1).map(([value, text]) => ({ value, label: text })),
  values: value === options[0][0] ? [] : [value],
  onChange: (v) => set((v[0] as T | undefined) ?? options[0][0]),
})

export const utilityFields = ({ role, setRole }: UtilityView): Field[] => [
  pinned('role', 'Role', ROLE_OPTIONS, role, setRole),
]
