import { BuyKind, type GunWin, type Player, usePlayers } from '@/api/generated'
import { KIND_WORD } from '@/components/players/fights/fights-data'
import { Hero } from '@/components/shared/cards/hero'
import { GunArt } from '@/components/shared/pictures/icons'
import { Skeleton } from '@/components/ui/skeleton'
import { ok } from '@/lib/query/api'
import { capitalise } from '@/lib/text/format'
import { placeWord } from '@/components/operator/fights-data'
import { gunsOfBuy, KINDS, playerGuns } from './guns-data'
import { stat } from '@/components/operator/operator-data'

function teamUse(rows: GunWin[], gun: string) {
  const [most] = KINDS.flatMap(([buy, label]) => {
    const guns = gunsOfBuy(rows, buy)
    const at = guns.findIndex((g) => g.weapon === gun)
    return at < 0 ? [] : [{ ...guns[at], at, when: label.toLowerCase() }]
  }).toSorted((a, b) => b.held.count - a.held.count)
  return (
    most && {
      line: `It is their ${placeWord(most.at)} gun in ${most.when}.`,
      stats: [
        stat(`Held in ${most.when}`, most.held, 'rounds', most.league_held),
        stat('Won with it', most.won, 'rounds', most.league_won),
      ],
    }
  )
}

function ownUse(p: Player, gun: string) {
  const held = p.guns.find((g) => g.weapon === gun)
  const guns = playerGuns(p, BuyKind.full)
  const at = guns.findIndex((g) => g.weapon === gun)
  if (!held && at < 0) return undefined
  return {
    line: at < 0 ? 'No kill with it in this window.' : `It is their ${placeWord(at)} gun by kills.`,
    stats: [
      ...(held
        ? [stat(`Of their ${KIND_WORD[held.kind] ?? 'rounds'}`, held.rounds, 'rounds')]
        : []),
      ...(at < 0 ? [] : [stat('Of their kills', guns[at].share, 'kills')]),
    ],
  }
}

type GunHeroProps = { team: string; gun: string; window?: string; player?: string }

export function GunHero({ team, gun, window, player }: GunHeroProps) {
  const q = usePlayers(team, { window })
  if (q.isPending)
    return <Skeleton role="status" aria-label="Loading" className="h-full min-h-80 rounded-lg" />
  const data = ok(q.data)
  const one = data?.players.find((p) => p.name === player)
  const use = one ? ownUse(one, gun) : teamUse(data?.gun_wins ?? [], gun)
  const [who, uses, holds] = one ? [one.name, 'uses', 'holds'] : ['they', 'use', 'hold']
  const name = capitalise(gun)
  return (
    <Hero
      mark="crosshair"
      title={use ? `A gun ${who} ${uses}` : `A gun ${who} rarely ${holds}`}
      name={name}
      art={<GunArt gun={gun} />}
      stats={use?.stats}
    >
      {use?.line ?? `${one ? `${who} never` : 'Nobody'} held the ${name} in this window.`}
    </Hero>
  )
}
