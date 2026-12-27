import { useState } from 'react'
import { BuyKind, usePlayers } from '@/api/generated'
import type { GunWin } from '@/api/generated'
import { Block, Seg } from '@/components/shared/layout'
import { Gun } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { ok } from '@/lib/query/api'
import { percentOf, solid } from '@/lib/stats/shapes'
import { shareTip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { LeagueLine } from '@/components/shared/bars'

const KINDS = [
  [BuyKind.full, 'Full buys'],
  [BuyKind.pistol, 'Pistol rounds'],
] as const
const SHOWN = 8

export const boardOf = (rows: GunWin[], buy: BuyKind) =>
  rows
    .filter((g) => g.buy === buy && g.held.count > 0)
    .sort((a, b) => b.held.count - a.held.count || a.weapon.localeCompare(b.weapon))
    .slice(0, SHOWN)

type GunBoardProps = { team: string; window?: string; map?: string }

export function GunBoard({ team, window, map }: GunBoardProps) {
  const [buy, setBuy] = useState<BuyKind>(BuyKind.full)
  const rows = ok(usePlayers(team, { window, map }).data)?.gun_wins ?? []
  const guns = boardOf(rows, buy)
  if (rows.length === 0) return null
  return (
    <Block
      mark="crosshair"
      title="Which guns win them rounds?"
      sub="Rounds a player had the gun after the buy, and how many of them the team won."
      lead="Arrow: rounds won with it, in points above or below the league (the line)."
    >
      <Seg label="Buy" value={buy} options={KINDS} onChange={setBuy} />
      <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
        {guns.map((g) => (
          <GunCard key={g.weapon} g={g} />
        ))}
      </ul>
    </Block>
  )
}

function GunCard({ g }: { g: GunWin }) {
  const gap =
    solid(g.won) && solid(g.league_won) ? percentOf(g.won) - percentOf(g.league_won) : undefined
  return (
    <li className="min-w-0">
      <div className="flex h-16 items-center">
        <Gun weapon={g.weapon} width={118} />
      </div>
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-medium">{capitalise(g.weapon)}</span>
        {gap !== undefined && (
          <span className="text-label text-muted-foreground">
            {gap === 0 ? 'as the league' : `${gap > 0 ? '▲' : '▼'} ${Math.abs(gap)} pts`}
          </span>
        )}
      </p>
      <Meter gun={g.weapon} label="Held" share={g.held} league={g.league_held} />
      <Meter gun={g.weapon} label="Won" share={g.won} league={g.league_won} strong />
    </li>
  )
}

type MeterProps = {
  gun: string
  label: string
  share: GunWin['held']
  league: GunWin['held']
  strong?: boolean
}

function Meter({ gun, label, share, league, strong }: MeterProps) {
  return (
    <div
      data-tip={shareTip(
        `${capitalise(gun)}: ${strong ? 'rounds won with it' : 'rounds they held it'}`,
        share,
        league,
        'rounds',
      )}
      className="row-live -mx-1 mt-0.5 rounded-sm px-1 pt-1"
    >
      <div className="relative h-1.5 rounded-full bg-track" aria-hidden>
        <span
          className={cn(
            'absolute inset-y-0 left-0',
            strong && solid(share) ? 'bg-bar' : 'bg-muted-foreground/50',
          )}
          style={{ width: `${share.total ? percentOf(share) : 0}%` }}
        />
        {solid(league) && <LeagueLine at={percentOf(league)} />}
      </div>
      <p className="mt-1 flex justify-between text-caption text-muted-foreground">
        <span>{label}</span>
        <Share share={share} unit="rounds" percent compact />
      </p>
    </div>
  )
}
