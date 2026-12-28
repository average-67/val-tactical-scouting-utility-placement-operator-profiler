import { type ReactNode, useState } from 'react'
import { BuyKind, usePlayers } from '@/api/generated'
import type { GunWin, Share } from '@/api/generated'
import { Block, Seg } from '@/components/shared/layout'
import { Gun } from '@/components/shared/icons'
import { Hint } from '@/components/shared/hint'
import { ok } from '@/lib/query/api'
import { isSmall, percentOf, solid, xOfN } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { chosenFirst, playerGuns } from './guns-data'

const KINDS = [
  [BuyKind.full, 'Full buys'],
  [BuyKind.pistol, 'Pistol rounds'],
] as const
const PLAYER_KINDS = [
  [BuyKind.full, 'Kills'],
  [BuyKind.pistol, 'Pistol rounds'],
] as const
const TEAM = 'team'
const SHOWN = 8

const SCALE =
  'The percent at the end of a bar is what its full length stands for: 50% for a smaller share, 100% for the others. Hover or tap a bar for the counts.'

const TEXT = {
  team: {
    lead: 'Bar: rounds with the gun, bright part: won. Arrow: win rate, in points above or below the league.',
    sub: `Rounds a player had the gun after the buy, and how many of them the team won. ${SCALE}`,
  },
  full: {
    lead: "Bar: this player's kills with the gun, out of all their kills.",
    sub: `Kills with abilities count in the total. ${SCALE}`,
  },
  pistol: {
    lead: 'Bar: pistol rounds this player had the gun.',
    sub: `The best pistol they held in each pistol round. ${SCALE}`,
  },
}

export const boardOf = (rows: GunWin[], buy: BuyKind) =>
  rows
    .filter((g) => g.buy === buy && g.held.count > 0)
    .sort((a, b) => b.held.count - a.held.count || a.weapon.localeCompare(b.weapon))
    .slice(0, SHOWN)

type GunBoardProps = {
  team: string
  window?: string
  map?: string
  player?: string
  gun?: string
}

export function GunBoard({ team, window, map, player: asked, gun }: GunBoardProps) {
  const [who, setWho] = useState<string>(asked ?? TEAM)
  const [picked, setBuy] = useState<typeof BuyKind.full | typeof BuyKind.pistol>()
  const data = ok(usePlayers(team, { window, map }).data)
  const rows = data?.gun_wins ?? []
  const players = data?.players.filter((p) => p.guns.length > 0 || p.weapon_kills.length > 0) ?? []
  if (rows.length === 0 && players.length === 0) return null
  const isPistol = players.some((p) => p.guns.some((g) => g.kind === 'pistol' && g.weapon === gun))
  const buy = picked ?? (isPistol ? BuyKind.pistol : BuyKind.full)
  const player = players.find((p) => p.name === who)
  const guns = chosenFirst(boardOf(rows, buy), gun)
  const own = player ? chosenFirst(playerGuns(player, buy), gun).slice(0, SHOWN) : []
  const [first] = player ? own : guns
  const none = !first
    ? 'No rounds to show here.'
    : gun && first.weapon !== gun && `${capitalise(gun)}: none in this window.`
  const word = buy === BuyKind.pistol ? 'Held' : 'Kills'
  const few = player ? own.some((g) => !solid(g.share)) : guns.some((g) => !solid(g.won))
  return (
    <Block mark="crosshair" title="Guns they use" {...TEXT[player ? buy : 'team']}>
      <div className="flex flex-wrap gap-2">
        <Seg
          label="Who"
          value={player?.name ?? TEAM}
          options={[[TEAM, 'Team'], ...players.map((p) => [p.name, p.name] as const)]}
          onChange={setWho}
        />
        <Seg
          label={player ? 'Show' : 'Buy'}
          value={buy}
          options={player ? PLAYER_KINDS : KINDS}
          onChange={setBuy}
        />
      </div>
      {none && <p className="mt-4 text-muted-foreground">{none}</p>}
      <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
        {player
          ? own.map((g) => (
              <GunCard key={g.weapon} weapon={g.weapon} chosen={g.weapon === gun}>
                <GunBar
                  word={word}
                  share={g.share}
                  tip={countLine(word, g.share, word === 'Kills' ? 'kills' : 'rounds')}
                />
              </GunCard>
            ))
          : guns.map((g) => (
              <GunCard key={g.weapon} weapon={g.weapon} chosen={g.weapon === gun} aside={gapOf(g)}>
                <GunBar
                  word="Held"
                  share={g.held}
                  won={g.won}
                  tip={
                    <>
                      <span className="block">
                        {countLine('Held', g.held, 'rounds', g.league_held)}
                      </span>
                      <span className="block">
                        {countLine('Won', g.won, 'rounds', g.league_won)}
                      </span>
                    </>
                  }
                />
              </GunCard>
            ))}
      </ul>
      <p className="mt-4 flex flex-wrap items-center gap-3 text-caption text-faint">
        <Key fill="bg-primary">{player ? `${word} with it` : 'Rounds won'}</Key>
        {!player && (
          <Key fill="bg-primary" dark>
            Rounds lost
          </Key>
        )}
        <Key fill="bg-track">{word === 'Kills' && player ? 'Other kills' : 'Not held'}</Key>
        {few && (
          <Key fill="bg-muted-foreground/50">
            Fewer than 8 {word === 'Kills' && player ? 'kills' : 'rounds'}
          </Key>
        )}
      </p>
    </Block>
  )
}

type KeyProps = { fill: string; dark?: boolean; children: ReactNode }

const Key = ({ fill, dark, children }: KeyProps) => (
  <span>
    <span aria-hidden className={cn('relative mr-1 inline-block size-2', fill)}>
      {dark && <span className="absolute inset-0 bg-black opacity-36" />}
    </span>
    {children}
  </span>
)

function gapOf(g: GunWin) {
  if (!solid(g.won) || !solid(g.league_won)) return undefined
  const gap = percentOf(g.won) - percentOf(g.league_won)
  return gap === 0 ? 'as the league' : `${gap > 0 ? '▲' : '▼'} ${Math.abs(gap)} pts`
}

type GunCardProps = { weapon: string; chosen: boolean; aside?: string; children: ReactNode }

const GunCard = ({ weapon, chosen, aside, children }: GunCardProps) => (
  <li
    aria-current={chosen || undefined}
    className={cn('min-w-0', chosen && '-m-2 rounded-md bg-accent-tint p-2')}
  >
    <div className="flex h-16 items-center">
      <Gun weapon={weapon} width={118} />
    </div>
    <p className="flex items-baseline justify-between gap-2">
      <span className="font-medium">{capitalise(weapon)}</span>
      {aside && <span className="text-label text-muted-foreground">{aside}</span>}
    </p>
    {children}
  </li>
)

const HALF = 50
const LABEL_FITS = 50
const END_COVERED = 80

const countLine = (label: string, share: Share, unit: string, league?: Share) =>
  `${label} ${xOfN(share, unit)}${solid(share) ? ` (${percentOf(share)}%)` : ''}${solid(league) ? `, league ${percentOf(league)}%` : ''}`

type GunBarProps = { word: string; share: Share; won?: Share; tip: ReactNode }

function GunBar({ word, share, won, tip }: GunBarProps) {
  const held = percentOf(share)
  const end = held < HALF ? HALF : 100
  const length = (100 * held) / end
  const enough = solid(won ?? share)
  const inside = length >= LABEL_FITS
  const label = (
    <span className="pl-2">
      <span className="max-sm:hidden">{word} </span>
      {isSmall(share) ? `${share.count}/${share.total}` : `${held}%`}
    </span>
  )
  return (
    <Hint wide tip={tip}>
      <span className="mt-1.5 flex h-7">
        <span className="relative flex flex-1 items-center bg-track text-label font-medium whitespace-nowrap transition-[margin] duration-(--dur) ease-(--ease) hover:-my-[3px]">
          <span
            className={cn(
              'relative isolate flex min-w-0.5 items-center self-stretch overflow-hidden',
              enough ? 'bg-primary text-primary-foreground' : 'bg-muted-foreground/50',
            )}
            style={{ width: `${length}%` }}
          >
            {won && enough && (
              <span
                aria-hidden
                className="absolute inset-y-0 right-0 -z-1 bg-black opacity-36"
                style={{ width: `${100 - percentOf(won)}%` }}
              />
            )}
            {inside && label}
          </span>
          {!inside && label}
          <span
            aria-hidden
            className={cn(
              'absolute right-2 text-caption',
              length > END_COVERED ? 'text-white' : 'text-muted-foreground',
            )}
          >
            {end}%
          </span>
        </span>
      </span>
    </Hint>
  )
}
