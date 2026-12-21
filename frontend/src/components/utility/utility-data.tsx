import type { useUtilityView } from '@/hooks/utility-view'
import type { AbilityRow, AnyCell, Spot } from '@/api/generated'
import type { LayerName, LayerShape } from '@/components/map/map-layers'
import type { LayerCell } from '@/lib/map/shapes'
import type { Line } from '@/components/shared/layout'
import type { MapPoint } from '@/components/map/map-view'
import { AbilityIcon } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { abilityTitle, cellToUv, type Cell } from '@/lib/map/layer'
import { percentOf, solid } from '@/lib/stats/shapes'
import { capitalise, sideWord } from '@/lib/text/format'

export type UtilityView = ReturnType<typeof useUtilityView>

export type Removal = { label: string; run: () => void }

export type SearchKey = 'side' | 'agent' | 'player' | 'ability'

export const utilityPoints = (points: UtilityView['points'], total: number): MapPoint[] =>
  points.map(({ best, ...m }) => ({
    ...m,
    tip: best.length > 1 && (
      <ul className="mt-1 space-y-0.5">
        {best.slice(0, 4).map(([a, n]) => (
          <li key={a} className="flex items-center gap-1.5 text-muted-foreground">
            <AbilityIcon ability={a} size={14} />
            {abilityTitle(a)}{' '}
            <span className="xn">
              {n}/{total}
            </span>
          </li>
        ))}
      </ul>
    ),
  }))

export const utilityLines = (lines: UtilityView['lines']): Line[] =>
  lines.map(({ row: r, lead }) => ({
    lead,
    rest: (
      <>
        <Share share={r.rounds} unit="rounds" percent />
        {r.median_t !== null && <>, usually {Math.round(r.median_t)} s into the live round</>}
        {r.top_player && <>, mostly {r.top_player}</>}.
      </>
    ),
  }))

type RemovalArgs = Pick<UtilityView, 'side' | 'agent' | 'player' | 'ability'> & {
  clear: (k: SearchKey) => void
}

export const activeRemovals = ({ side, agent, player, ability, clear }: RemovalArgs): Removal[] =>
  [
    side && { label: `Remove Side: ${capitalise(sideWord(side))}`, run: () => clear('side') },
    agent.length > 0 && {
      label: `Remove Agent: ${agent.map(capitalise).join(', ')}`,
      run: () => clear('agent'),
    },
    player.length > 0 && {
      label: `Remove Player: ${player.join(', ')}`,
      run: () => clear('player'),
    },
    ability && { label: `Remove Ability: ${abilityTitle(ability)}`, run: () => clear('ability') },
  ].filter((x): x is Removal => !!x)

type CellCopyArgs = {
  ability: string
  hasRow: boolean
  drawn?: string
  againstName?: string
}

export const cellFloor = (againstName?: string) =>
  `A cell needs 8 casts to show${againstName ? `, here over the maps against ${againstName}` : ''}.`

export const noCellWhy = ({ ability, hasRow, drawn, againstName }: CellCopyArgs) =>
  `${drawn ?? (hasRow ? `${abilityTitle(ability)}: too few casts to publish a count.` : `${abilityTitle(ability)}: no cast in these maps.`)} ${cellFloor(againstName)}`

const SHAPE_OF: Record<string, LayerShape['kind']> = {
  smoke: 'smoke',
  wall: 'wall',
  placeable: 'trap',
  recon: 'recon',
  flash: 'flash',
}

const sumBy = (xs: { u: number; v: number; count: number; total: number }[]) => {
  const by = new Map<string, LayerCell>()
  for (const x of xs) {
    const c = by.get(`${x.u},${x.v}`) ?? { u: x.u, v: x.v, count: 0, total: 0 }
    c.count += x.count
    c.total = (c.total ?? 0) + x.total
    by.set(`${x.u},${x.v}`, c)
  }
  return [...by.values()]
}

// Rounds per cell: one ability's own rows, else the any-ability cells when no cut is on, else casts.
export function drawCells(
  drawn: Cell[],
  any: AnyCell[] | undefined,
  grid: number,
  { side, ability, cut }: { side?: string; ability?: string; cut: boolean },
): { cells: LayerCell[]; unit: 'rounds' | 'casts' } {
  if (ability && drawn.length && drawn.every((c) => c.rounds !== undefined))
    return {
      cells: sumBy(drawn.map((c) => ({ ...c, count: c.rounds!, total: c.roundsTotal! }))),
      unit: 'rounds',
    }
  if (!cut && any?.length)
    return {
      cells: sumBy(
        any
          .filter((a) => !side || a.side === side)
          .map((a) => ({
            ...cellToUv(a.cell, grid),
            count: a.rounds.count,
            total: a.rounds.total,
          })),
      ),
      unit: 'rounds',
    }
  return { cells: drawn.map((c) => ({ u: c.u, v: c.v, count: c.count })), unit: 'casts' }
}

type DrawShapesArgs = {
  spots: Spot[]
  grid: number
  rows: AbilityRow[]
  allowed: Set<string>
  side?: string
}

export const drawShapes = ({ spots, grid, rows, allowed, side }: DrawShapesArgs): LayerShape[] =>
  spots
    .filter((x) => allowed.has(x.ability) && (!side || x.side === side))
    .flatMap((x) => {
      const kind = SHAPE_OF[rows.find((r) => r.ability === x.ability)?.cls ?? '']
      return kind
        ? [{ id: `${x.ability}-${x.cell}-${x.side}`, kind, ...cellToUv(x.cell, grid) }]
        : []
    })

export const drawNames = (drawn: Cell[]): LayerName[] => {
  const by = new Map<string, LayerName & { n: number }>()
  for (const c of drawn)
    if (c.callout) {
      const e = by.get(c.callout) ?? { u: c.u, v: c.v, callout: c.callout, n: 0 }
      e.n += c.count
      by.set(c.callout, e)
    }
  return [...by.values()].sort((a, b) => b.n - a.n).slice(0, 10)
}

// Position of a median on the 0-100 s round axis, in percent; clamped so a late cast stays on the strip.
export const roundPos = (seconds: number) => Math.min(Math.max(seconds, 0), 100)

const CHAIN: Record<string, string[]> = {
  flash_wall: ['flash', 'wall'],
  flash_smoke: ['flash', 'smoke'],
  wall_smoke: ['wall', 'smoke'],
  flash_combo: ['flash', 'wall', 'smoke'],
  flash_chain: ['flash', 'flash'],
}

// The ability the team used most of a kind, to stand for the kind as an icon; undefined without a cast.
export const kindAbility = (rows: AbilityRow[], kind: string) =>
  rows.filter((r) => r.cls === kind).sort((a, b) => b.rounds.count - a.rounds.count)[0]?.ability

// One icon key per link of a combo; links with no ability of that kind on the map are left out.
export const chainAbilities = (combo: string, rows: AbilityRow[]) =>
  (CHAIN[combo] ?? []).flatMap((k) => kindAbility(rows, k) ?? [])

// The spot to name in the headline: the placed ability with the biggest share of rounds from one
// place (any class when nothing placed has one), on the chosen side or either.
export function headlineSpot(rows: AbilityRow[], spots: Spot[], side?: string) {
  const placed = new Set(rows.filter((r) => r.cls === 'placeable').map((r) => r.ability))
  const named = spots.filter((s) => s.callout && solid(s.rounds) && (!side || s.side === side))
  const pool = named.filter((s) => placed.has(s.ability))
  return (pool.length ? pool : named).sort(
    (a, b) => percentOf(b.rounds) - percentOf(a.rounds) || b.rounds.count - a.rounds.count,
  )[0]
}
