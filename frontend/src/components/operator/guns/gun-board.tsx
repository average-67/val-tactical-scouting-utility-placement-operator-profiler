import type { ReactNode } from 'react'
import { BuyKind, usePlayers } from '@/api/generated'
import type { GunWin, Player, Share as ShareValue } from '@/api/generated'
import { BarList } from '@/components/shared/charts/bars'
import { GoLink, GoSign } from '@/components/shared/layout/go'
import { Block, Note, Seg } from '@/components/shared/layout/block'
import { Share } from '@/components/shared/charts/share'
import { Gun } from '@/components/shared/pictures/icons'
import { useLinks } from '@/hooks/address/use-links'
import { useChoice, usePick } from '@/hooks/address/use-pick'
import { ok } from '@/lib/query/api'
import { solid } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { LeagueBeside } from '@/components/shared/pictures/league'
import { cn } from '@/lib/utils'
import { chosenFirst, gunsOfBuy, KINDS, playerGuns, usualBuy } from './guns-data'

const PLAYER_KINDS = [
  [BuyKind.full, 'Kills'],
  [BuyKind.pistol, 'Pistol rounds'],
] as const
const SHOWN = 8

const TEXT = {
  team: {
    lead: 'Held: rounds with the gun. Won: rounds won with it. White line: the league.',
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

export const boardOf = (rows: GunWin[], buy: BuyKind, gun?: string) =>
  chosenFirst(gunsOfBuy(rows, buy), gun).slice(0, SHOWN)

type BoardPick = { rows: GunWin[]; player?: Player; buy: BuyKind; gun?: string }

function boardCards({ rows, player, buy, gun }: BoardPick): Omit<GunBarsProps, 'unit'>[] {
  if (!player)
    return boardOf(rows, buy, gun).map((g) => ({
      weapon: g.weapon,
      rows: [
        ['Held', g.held, g.league_held],
        ['Won', g.won, g.league_won],
      ],
    }))
  const word = buy === BuyKind.pistol ? 'Held' : 'Kills'
  return chosenFirst(playerGuns(player, buy), gun)
    .slice(0, SHOWN)
    .map((g) => ({ weapon: g.weapon, rows: [[word, g.share]] }))
}

function noneOf(first?: string, gun?: string) {
  if (!first) return 'No rounds to show here.'
  return gun && first !== gun && `${capitalise(gun)}: none in this window.`
}

type GunBoardProps = {
  team: string
  window?: string
  map?: string
  player?: string
  gun?: string
  aside?: string
}

export function GunBoard({ team, window, map, player: asked, gun, aside }: GunBoardProps) {
  const { pick: who = asked } = usePick('who')
  const data = ok(usePlayers(team, { window, map }).data)
  const rows = data?.gun_wins ?? []
  const players = data?.players.filter((p) => p.guns.length > 0 || p.weapon_kills.length > 0) ?? []
  const player = players.find((p) => p.name === who)
  const [buy, setBuy] = useChoice('buy', KINDS, usualBuy(rows, players, gun, !!player))
  if (rows.length === 0 && players.length === 0) return null
  const cards = boardCards({ rows, player, buy, gun })
  const none = noneOf(cards[0]?.weapon, gun)
  const unit = !player ? 'player rounds' : buy === BuyKind.pistol ? 'rounds' : 'kills'
  return (
    <Block
      mark="crosshair"
      title={player ? `Guns of ${player.name}` : 'Guns'}
      {...TEXT[player ? (buy === BuyKind.pistol ? 'pistol' : 'full') : 'team']}
      aside={aside}
      controls={
        <Seg
          label={player ? 'Show' : 'Buy'}
          value={buy}
          options={player ? PLAYER_KINDS : KINDS}
          onChange={setBuy}
        />
      }
    >
      {none && <Note>{none}</Note>}
      <ul className="grid gap-2 @md:grid-cols-2 @3xl:grid-cols-4">
        {cards.map((c) => (
          <GunCard key={c.weapon} weapon={c.weapon} map={map} chosen={c.weapon === gun}>
            <GunBars {...c} unit={unit} />
          </GunCard>
        ))}
      </ul>
    </Block>
  )
}

type GunCardProps = {
  weapon: string
  map?: string
  chosen: boolean
  children: ReactNode
}

function GunCard({ weapon, map, chosen, children }: GunCardProps) {
  const links = useLinks()
  return (
    <li
      aria-current={chosen || undefined}
      className={cn(
        'min-w-0 rounded-md bg-raised p-3 @min-[22rem]:@max-md:grid @min-[22rem]:@max-md:grid-cols-[7rem_minmax(0,1fr)] @min-[22rem]:@max-md:items-center @min-[22rem]:@max-md:gap-x-4',
        chosen && 'chosen',
      )}
    >
      <div className="relative row-live -mx-1.5 rounded-sm px-1.5 pb-1">
        <div className="grid h-20 place-items-center">
          <Gun weapon={weapon} width={160} />
        </div>
        <p className="font-medium">
          <GoLink go={links.gun(weapon, map)} whole>
            {capitalise(weapon)}
          </GoLink>
          <GoSign />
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
      unit={unit}
      items={rows.map(([label, share, league]) => ({
        key: label,
        label,
        name: `${capitalise(weapon)}: ${label.toLowerCase()}`,
        share,
        ref: solid(league) ? league : undefined,
        text: (
          <>
            <Share share={share} unit={unit} percent compact />
            <LeagueBeside league={league} />
          </>
        ),
      }))}
    />
  </div>
)
