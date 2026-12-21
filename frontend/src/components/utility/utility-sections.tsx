import type { ReactNode } from 'react'
import type { AbilityRow } from '@/api/generated'
import { Side } from '@/api/generated'
import { Block, KpiStrip, Note, Seg, Verdict } from '@/components/shared/layout'
import { MapView } from '@/components/map/map-view'
import { MapLayers } from '@/components/map/map-layers'
import { MapSide } from '@/components/map/use-map-view'
import { EmptyState } from '@/components/shared/section'
import { Kpi } from '@/components/shared/viz'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import { portrait } from '@/lib/game/val-assets'
import { casts, CLS_OPTIONS, classHeading, ROLE_OPTIONS } from '@/hooks/utility-view'
import { Button } from '@/components/ui/button'
import {
  drawCells,
  drawNames,
  drawShapes,
  noCellWhy,
  utilityLines,
  utilityPoints,
} from './utility-data'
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
  const { base, top } = v
  return (
    <Verdict
      compact
      lines={utilityLines(v.lines)}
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

export function UtilityKpis({ v }: ViewProps) {
  const { placed, side, sum, total } = v
  return (
    <KpiStrip>
      {placed.slice(0, 2).map((r) => (
        <Kpi
          key={r.ability}
          label={`${capitalise(r.agent)} ${abilityTitle(r.ability).toLowerCase()}: rounds with a cast`}
          share={r.rounds}
          unit="rounds"
          note={
            r.buy_phase.total
              ? `${r.buy_phase.count}/${r.buy_phase.total} casts in the buy phase`
              : undefined
          }
        />
      ))}
      {!side &&
        Object.values(Side).map((sd) => (
          <Kpi
            key={sd}
            label={`${capitalise(sideWord(sd))} casts in marked cells`}
            share={casts(
              sum((c) => c.side === sd),
              total,
            )}
            unit="casts"
          />
        ))}
    </KpiStrip>
  )
}

type UtilityMapBlockProps = ViewProps & {
  map: string
  layer: NonNullable<UtilityView['layer']>
  onSide: (s: MapSide) => void
  setAbility: (a?: string) => void
  // lines and places drawn on the map: the habit spots with their aim
  extra?: ReactNode
}

export function UtilityMapBlock({
  v,
  map,
  layer,
  onSide,
  setAbility,
  extra,
}: UtilityMapBlockProps) {
  const { ability, rowsAll, drawn, againstName, side, player, dot, setDot, on, pin, setPin, all } =
    v
  const points = utilityPoints(v.points, v.total)
  return (
    <div data-attn="utility-map" className="min-w-0 [&>section]:h-full">
      <Block
        title="Where do they cast from?"
        sub="Where the caster stood, not where the ability landed; cells with 8 or more casts. Size is the casts there, hover or focus a row of the list to light its casts; tap one to keep only its casts"
      >
        <div className="mb-3">
          <Seg
            label="Map view"
            value={v.draw ? 'draw' : 'heat'}
            options={[
              ['heat', 'Density'],
              ['draw', 'Draw'],
            ]}
            onChange={(x) => v.setDraw(x === 'draw')}
          />
        </div>
        {ability && points.length === 0 ? (
          <EmptyState
            what={`No ${abilityTitle(ability)} cell to draw`}
            why={noCellWhy({
              ability,
              hasRow: rowsAll.some((r) => r.ability === ability),
              drawn,
              againstName,
            })}
            remove={[
              {
                label: `Remove Ability: ${abilityTitle(ability)}`,
                run: () => setAbility(undefined),
              },
            ]}
          />
        ) : v.draw ? (
          <DrawMap v={v} map={map} layer={layer} />
        ) : (
          <MapView
            map={map}
            points={points}
            unit="casts"
            grid={layer.grid}
            side={side ?? MapSide.both}
            onSide={onSide}
            hover={dot}
            lit={on}
            onHover={setDot}
            selected={pin}
            onSelect={setPin}
            max={Math.max(1, ...all.map((c) => c.count))}
            defaultMode="heat"
            layer={extra}
            className="max-w-[720px]"
          />
        )}
        {player.length > 0 && (
          <p className="mt-3 text-label text-faint">
            With a player chosen, the list keeps abilities that player has cast at a listed spot, so
            it can miss some. The map still draws every cast of those abilities, because the map
            data does not record who cast.
          </p>
        )}
      </Block>
    </div>
  )
}

type DrawMapProps = ViewProps & { map: string; layer: NonNullable<UtilityView['layer']> }

function DrawMap({ v, map, layer }: DrawMapProps) {
  const { drawnCells, side, ability, rows, allowed, spotsOut, cls, role, agent } = v
  const cut = agent.length > 0 || cls !== 'all' || role !== 'all'
  const { cells, unit } = drawCells(drawnCells, layer.cells_any, layer.grid, { side, ability, cut })
  return (
    <MapLayers
      map={map}
      cells={cells}
      unit={unit}
      names={drawNames(drawnCells)}
      shapes={drawShapes({
        spots: spotsOut?.spots ?? [],
        grid: spotsOut?.grid ?? layer.grid,
        rows,
        allowed,
        side,
      })}
    />
  )
}

export function UtilityListBlock({ v }: ViewProps) {
  const { pin, setPin, visible } = v
  return (
    <div data-attn="utility-list" className="min-w-0 [&>section]:h-full">
      <Block
        title="Which abilities do they use?"
        sub="Placed utility first. Rounds with a cast, out of all their rounds on the map; click an icon to filter the map. The dot on the 0-100 s strip is the median cast time after the buy phase, with the casts behind it. In buy phase: casts before the round goes live, out of the ability's casts. Under each ability: the agent, and who cast it most."
      >
        {pin && (
          <p className="mb-3 text-label text-muted-foreground">
            Showing the abilities cast in the pinned cell.{' '}
            <Button variant="link" onClick={() => setPin(undefined)}>
              Show all
            </Button>
          </p>
        )}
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
