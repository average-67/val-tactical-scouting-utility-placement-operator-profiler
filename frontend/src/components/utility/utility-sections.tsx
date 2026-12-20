import { Fragment } from 'react'
import type { AbilityRow } from '@/api/generated'
import { Side } from '@/api/generated'
import { PlayerFlag } from '@/components/shared/player-flag'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon } from '@/components/shared/icons'
import { Block, KpiStrip, Note, Seg, Verdict } from '@/components/shared/layout'
import { MapView } from '@/components/map/map-view'
import { MapLayers } from '@/components/map/map-layers'
import { MapSide } from '@/components/map/use-map-view'
import { Share } from '@/components/shared/share'
import { EmptyState } from '@/components/shared/section'
import { Kpi } from '@/components/shared/viz'
import { Tip } from '@/components/shared/hint'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import { portrait } from '@/lib/game/val-assets'
import { cn } from '@/lib/utils'
import { BUY_OPTIONS, casts, CLS_OPTIONS, classHeading, ROLE_OPTIONS } from '@/hooks/utility-view'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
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

export function UtilityChips({ v }: ViewProps) {
  const { cls, setCls, role, setRole, buy, setBuy } = v
  return (
    <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
      <Seg label="Kind" value={cls} options={CLS_OPTIONS} onChange={setCls} />
      <Seg label="Role" value={role} options={ROLE_OPTIONS} onChange={setRole} />
      <Seg label="Round type" value={buy} options={BUY_OPTIONS} onChange={setBuy} />
    </div>
  )
}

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
}

export function UtilityMapBlock({ v, map, layer, onSide, setAbility }: UtilityMapBlockProps) {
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
  const { drawnCells, side, ability, rows, allowed, spotsOut, cls, role, buy, agent } = v
  const cut = agent.length > 0 || cls !== 'all' || role !== 'all' || buy !== 'all'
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

type UtilityListBlockProps = ViewProps & { setAbility: (a?: string) => void }

export function UtilityListBlock({ v, setAbility }: UtilityListBlockProps) {
  const { pin, setPin, visible } = v
  return (
    <div data-attn="utility-list" className="min-w-0 [&>section]:h-full">
      <Block
        title="Which abilities do they use?"
        sub="Placed utility first. Rounds with a cast, out of all their rounds on the map; click a row to filter the map. In buy phase: casts before the round goes live, out of the ability's casts. Median, live: seconds after the buy phase, with the casts behind it. The name under each ability: who cast it most."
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
            <Table className="sm:table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead>Ability, by</TableHead>
                  <TableHead className="w-[7rem] pl-3 text-right">Rounds with a cast</TableHead>
                  <TableHead className="w-[7rem] pl-3 text-right max-sm:hidden">
                    In buy phase
                  </TableHead>
                  <TableHead className="w-[4.5rem] pl-3 text-right max-sm:hidden">
                    Median, live
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((r, i) => (
                  <Fragment key={r.ability}>
                    {(i === 0 || visible[i - 1].cls !== r.cls) && <ClassHeadingRow cls={r.cls} />}
                    <AbilityTableRow v={v} r={r} setAbility={setAbility} />
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Block>
    </div>
  )
}

type ClassHeadingRowProps = { cls: string }

function ClassHeadingRow({ cls }: ClassHeadingRowProps) {
  const heading = classHeading(cls)
  return (
    <TableRow key={`h-${cls}`} className="border-0">
      <TableCell colSpan={4} className="pt-3 pb-1 text-label font-medium text-faint">
        {heading?.[1]}
        {heading?.[2] && <span className="font-normal normal-case">, {heading?.[2]}</span>}
      </TableCell>
    </TableRow>
  )
}

type AbilityTableRowProps = ViewProps & { r: AbilityRow; setAbility: (a?: string) => void }

function AbilityTableRow({ v, r, setAbility }: AbilityTableRowProps) {
  const { ability, on, setHover } = v
  return (
    <TableRow
      onMouseEnter={() => setHover(r.ability)}
      onMouseLeave={() => setHover(undefined)}
      onClick={() => setAbility(r.ability)}
      className={cn(
        'cursor-pointer hover:bg-accent',
        (on === r.ability || ability === r.ability) && 'bg-accent',
      )}
    >
      <TableCell className="py-1.5">
        <button
          type="button"
          aria-label={`Filter by ${abilityTitle(r.ability)}`}
          aria-pressed={ability === r.ability}
          onFocus={() => setHover(r.ability)}
          onBlur={() => setHover(undefined)}
          onClick={(e) => {
            e.stopPropagation()
            setAbility(r.ability)
          }}
          className="flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring"
        >
          <AgentIcon name={capitalise(r.agent)} size={22} />
          <AbilityIcon ability={r.ability} size={20} />
          <span className="block min-w-0 truncate">{abilityTitle(r.ability)}</span>
        </button>
        {r.top_player && (
          <span className="block truncate pl-[52px] text-caption text-muted-foreground">
            <PlayerFlag handle={r.top_player} />
            {r.top_player}
          </span>
        )}
      </TableCell>
      <TableCell className="pl-3 text-right">
        <Share share={r.rounds} unit="rounds" percent compact />
      </TableCell>
      <TableCell className="pl-3 text-right max-sm:hidden">
        <Share share={r.buy_phase} unit="casts" percent compact />
      </TableCell>
      <TableCell className="pl-3 text-right max-sm:hidden">
        {r.median_t === null ? (
          <Tip tip="Under 2 maps">
            <span className="text-faint">none</span>
          </Tip>
        ) : (
          <>
            <span className="xn">{Math.round(r.median_t)} s</span>
            <span className="block xn">
              {r.timed.count}/{r.timed.total}
            </span>
          </>
        )}
      </TableCell>
    </TableRow>
  )
}
