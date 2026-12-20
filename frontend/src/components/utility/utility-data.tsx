import type { useUtilityView } from '@/hooks/utility-view'
import type { Line } from '@/components/shared/layout'
import type { MapPoint } from '@/components/map/map-view'
import { AbilityIcon } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { abilityTitle } from '@/lib/map/layer'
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
