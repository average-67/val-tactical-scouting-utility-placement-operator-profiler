import type { ReactNode } from 'react'
import { BuyKind, usePlayers } from '@/api/generated'
import type { GunWin, Share as ShareValue } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { GoLink, GoSign } from '@/components/shared/go'
import { Block, Note, Seg } from '@/components/shared/layout'
import { LEAGUE_LINE, Legend } from '@/components/shared/legend'
import { Share } from '@/components/shared/share'
import { Gun } from '@/components/shared/icons'
import { useLinks } from '@/hooks/use-links'
import { useChoice, usePick } from '@/hooks/use-pick'
import { ok } from '@/lib/query/api'
import { isFaded, percentOf, solid } from '@/lib/stats/shapes'
import { gapPoints } from '@/lib/stats/tip'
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

const TEXT = {
  team: {
    lead: 'Held: rounds with the gun. Won: rounds won with it. Arrow: win rate, in points above or below the league.',
    sub: 'Rounds a player had the gun after the buy, and how many of them the team won.',
  },
  full: {
    lead: "Kills: this player's kills with the gun, out of all their kills.",
    sub: 'Kills with abilities count in the total.',
  },
  pistol: {
    lead: 'Held: pistol rounds this player had the gun.',
    sub: 'The best pistol they held in each pistol round.',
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
  const { pick: who = asked, setPick: setWho } = usePick('who')
  const data = ok(usePlayers(team, { window, map }).data)
  const rows = data?.gun_wins ?? []
  const players = data?.players.filter((p) => p.guns.length > 0 || p.weapon_kills.length > 0) ?? []
  const isPistol = players.some((p) => p.guns.some((g) => g.kind === 'pistol' && g.weapon === gun))
  const [buy, setBuy] = useChoice('buy', KINDS, isPistol ? BuyKind.pistol : BuyKind.full)
  if (rows.length === 0 && players.length === 0) return null
  const player = players.find((p) => p.name === who)
  const guns = chosenFirst(boardOf(rows, buy), gun)
  const own = player ? chosenFirst(playerGuns(player, buy), gun).slice(0, SHOWN) : []
  const [first] = player ? own : guns
  const none = !first
    ? 'No rounds to show here.'
    : gun && first.weapon !== gun && `${capitalise(gun)}: none in this window.`
  const word = buy === BuyKind.pistol ? 'Held' : 'Kills'
  const unit = player && word === 'Kills' ? 'kills' : 'rounds'
  const few = player
    ? own.some((g) => isFaded(g.share))
    : guns.some((g) => isFaded(g.held) || isFaded(g.won))
  const compared = !player && guns.some((g) => solid(g.league_held) || solid(g.league_won))
  return (
    <Block
      mark="crosshair"
      title="Guns they use"
      {...TEXT[player ? buy : 'team']}
      controls={
        <>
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
        </>
      }
    >
      {none && <Note>{none}</Note>}
      {(few || compared) && <Legend items={compared ? [LEAGUE_LINE] : []} few={few && unit} />}
      <ul className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
        {player
          ? own.map((g) => (
              <GunCard key={g.weapon} weapon={g.weapon} map={map} chosen={g.weapon === gun}>
                <GunBars weapon={g.weapon} unit={unit} rows={[[word, g.share]]} />
              </GunCard>
            ))
          : guns.map((g) => (
              <GunCard
                key={g.weapon}
                weapon={g.weapon}
                map={map}
                chosen={g.weapon === gun}
                aside={gapOf(g)}
              >
                <GunBars
                  weapon={g.weapon}
                  unit={unit}
                  rows={[
                    ['Held', g.held, g.league_held],
                    ['Won', g.won, g.league_won],
                  ]}
                />
              </GunCard>
            ))}
      </ul>
    </Block>
  )
}

function gapOf(g: GunWin) {
  if (!solid(g.won) || !solid(g.league_won)) return undefined
  const gap = gapPoints(percentOf(g.won), percentOf(g.league_won))
  return gap === 'same' ? 'as the league' : gap
}

type GunCardProps = {
  weapon: string
  map?: string
  chosen: boolean
  aside?: string
  children: ReactNode
}

function GunCard({ weapon, map, chosen, aside, children }: GunCardProps) {
  const links = useLinks()
  return (
    <li
      aria-current={chosen || undefined}
      className={cn('-m-2 min-w-0 rounded-md p-2', chosen && 'chosen')}
    >
      <div className="relative row-live -mx-1.5 rounded-sm px-1.5 pb-1">
        <div className="flex h-16 items-center">
          <Gun weapon={weapon} width={118} />
        </div>
        <p className="flex items-baseline justify-between gap-2">
          <span className="font-medium">
            <GoLink go={links.gun(weapon, map)} whole className="no-underline">
              {capitalise(weapon)}
            </GoLink>
            <GoSign />
          </span>
          {aside && <span className="text-label text-muted-foreground">{aside}</span>}
        </p>
      </div>
      {children}
    </li>
  )
}

type GunBarsProps = {
  weapon: string
  unit: string
  rows: [label: string, share: ShareValue, league?: ShareValue][]
}

const GunBars = ({ weapon, unit, rows }: GunBarsProps) => (
  <div className="mt-1.5">
    <BarList
      stacked
      nameLine={false}
      unit={unit}
      items={rows.map(([label, share, league]) => ({
        key: label,
        label,
        name: `${capitalise(weapon)}: ${label.toLowerCase()}`,
        share,
        ref: solid(league) ? league : undefined,
        text: <Share share={share} unit={unit} percent compact className="max-sm:[&_.xn]:block" />,
      }))}
    />
  </div>
)
