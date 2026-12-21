import type { AbilityRow } from '@/api/generated'
import { Block, Note, Verdict } from '@/components/shared/layout'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { useTeamList } from '@/hooks/use-teams'
import { percentOf } from '@/lib/stats/shapes'
import { EmptyState } from '@/components/shared/section'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import { portrait } from '@/lib/game/val-assets'
import { CLS_OPTIONS, classHeading, ROLE_OPTIONS } from '@/hooks/utility-view'
import { headlineSpot, noCellWhy, utilityLines } from './utility-data'
import type { Removal, UtilityView } from './utility-data'
import type { Field } from '@/components/filters/filter-panel'
import { AbilityTile } from './utility-tiles'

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
  const { base, top, map, team, spotsOut, side } = v
  const name = useTeamList().name(team)
  const spot = headlineSpot(base, spotsOut?.spots ?? [], side)
  const lead: Line[] =
    spot && map
      ? [
          {
            lead: `${name} most often (${percentOf(spot.rounds)}%) uses their ${capitalise(spot.agent)}'s ${abilityTitle(spot.ability).toLowerCase()} at ${spot.callout} on ${mapTitle(map)}.`,
            rest: (
              <>
                <Share share={spot.rounds} unit="rounds" percent /> with {capitalise(spot.agent)} on{' '}
                {sideWord(spot.side)}, the league{' '}
                <Share share={spot.league} unit="rounds" percent />.
              </>
            ),
          },
        ]
      : []
  return (
    <Verdict
      compact
      lines={[...lead, ...utilityLines(v.lines)]}
      empty={`0/${base.length} abilities here are placed often enough to name a favourite.`}
      image={
        top && <img src={portrait(top.agent)} alt="" className="h-full max-h-40 object-contain" />
      }
    />
  )
}

// class and role sit in the filter row as chips like the others; 'all' is their Any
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

export const utilityFields = ({ cls, setCls, role, setRole }: UtilityView): Field[] => [
  pinned('class', 'Class', CLS_OPTIONS, cls, setCls),
  pinned('role', 'Role', ROLE_OPTIONS, role, setRole),
]

export function UtilityListBlock({ v }: ViewProps) {
  const { visible } = v
  return (
    <div data-attn="utility-list" className="min-w-0 [&>section]:h-full">
      <Block
        title="Which abilities do they use?"
        sub="Rounds with a cast, out of all their rounds on the map. The dot is the usual cast time after the buy phase. Hover an ability to light it on the map."
      >
        {visible.length === 0 ? (
          <Note>No ability for this filter.</Note>
        ) : (
          <div className="max-h-[640px] overflow-auto">
            {visible.map((r, i) =>
              i === 0 || visible[i - 1].cls !== r.cls ? (
                <ClassGroup
                  key={r.cls}
                  cls={r.cls}
                  rows={visible.filter((x) => x.cls === r.cls)}
                  v={v}
                />
              ) : null,
            )}
          </div>
        )}
      </Block>
    </div>
  )
}

type ClassGroupProps = ViewProps & { cls: string; rows: AbilityRow[] }

function ClassGroup({ v, cls, rows }: ClassGroupProps) {
  const heading = classHeading(cls)
  const { ability, on, setHover } = v
  return (
    <section className="mb-3">
      <h3 className="pt-3 pb-1 text-label font-medium text-faint">
        {heading?.[1]}
        {heading?.[2] && <span className="font-normal normal-case">, {heading[2]}</span>}
      </h3>
      <ul className="grid gap-1 sm:grid-cols-2">
        {rows.map((r) => (
          <AbilityTile
            key={r.ability}
            r={r}
            on={on === r.ability || ability === r.ability}
            onHover={setHover}
          />
        ))}
      </ul>
    </section>
  )
}
