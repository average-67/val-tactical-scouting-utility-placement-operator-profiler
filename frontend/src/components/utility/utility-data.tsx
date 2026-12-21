import type { useUtilityView } from '@/hooks/utility-view'
import type { AbilityRow, Spot } from '@/api/generated'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { abilityTitle } from '@/lib/map/layer'
import { percentOf, solid } from '@/lib/stats/shapes'
import { capitalise, sideWord } from '@/lib/text/format'

export type UtilityView = ReturnType<typeof useUtilityView>

export type Removal = { label: string; run: () => void }

export type SearchKey = 'side' | 'agent' | 'player' | 'ability'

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
