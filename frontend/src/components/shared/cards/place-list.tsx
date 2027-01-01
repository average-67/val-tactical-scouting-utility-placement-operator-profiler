import type { ReactNode } from 'react'
import { type Share, Side } from '@/api/generated'
import { BarList } from '@/components/shared/charts/bars'
import { SideDot } from '@/components/shared/pictures/icons'
import { PlayerName } from '@/components/shared/layout/names'
import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import type { Go } from '@/lib/nav/go'
import { tellApart } from '@/lib/text/format'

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
  link?: Go
}

type PlaceListProps = {
  rows: PlaceRow[]
  unit: string
  map?: string
  active?: string
  pinned?: string
  onHover: (id?: string) => void
  onPick?: (id: string) => void
}

const FILL: Record<string, string> = { [Side.attacker]: 'bg-side-1', [Side.defender]: 'bg-side-2' }

const told = (rows: PlaceRow[]) => {
  const plain = rows.every((r) => !r.player && !r.what)
  const names = tellApart(rows.map((r) => r.name))
  return plain ? rows.map((r, i) => ({ ...r, name: names[i] })) : rows
}

export const PlaceList = ({ rows, unit, map, active, pinned = '', ...on }: PlaceListProps) => (
  <BarList
    {...on}
    stacked
    unit={unit}
    hl={active}
    pinned={pinned}
    items={told(rows).map(({ id, name, share, side, icon, player, league, what, note, link }) => ({
      key: id,
      link,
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
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {(player || what) && (
            <span>
              {player && (
                <>
                  <PlayerFlag handle={player} />
                  <PlayerName name={player} map={map} />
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
