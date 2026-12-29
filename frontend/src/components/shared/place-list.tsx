import type { ReactNode } from 'react'
import { type Share, Side } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { SideDot } from '@/components/shared/icons'
import { PlayerFlag } from '@/components/shared/player-flag'

type PlaceRow = {
  id: string
  name: string
  share: Share
  side?: string
  icon?: ReactNode
  player?: string | null
  league?: Share
  what?: ReactNode
  note?: ReactNode
}

type PlaceListProps = {
  rows: PlaceRow[]
  unit: string
  active?: string
  pinned?: string
  onHover: (id?: string) => void
  onPick?: (id: string) => void
}

const FILL: Record<string, string> = { [Side.attacker]: 'bg-side-1', [Side.defender]: 'bg-side-2' }

export const PlaceList = ({ rows, unit, active, pinned = '', ...on }: PlaceListProps) => (
  <BarList
    {...on}
    stacked
    unit={unit}
    hl={active}
    pinned={pinned}
    items={rows.map(({ id, name, share, side, icon, player, league, what, note }) => ({
      key: id,
      name,
      label: (
        <span className="inline-flex items-center gap-2 font-medium">
          {side && <SideDot side={side} />}
          {name}
        </span>
      ),
      icon,
      share,
      ref: league,
      fill: side && FILL[side],
      note: (player || what || note) && (
        <span className="flex flex-wrap items-center gap-x-3">
          {(player || what) && (
            <span>
              {player && (
                <>
                  <PlayerFlag handle={player} />
                  {player}
                </>
              )}
              {player && what && ', '}
              {what}
            </span>
          )}
          {note}
        </span>
      ),
    }))}
  />
)
