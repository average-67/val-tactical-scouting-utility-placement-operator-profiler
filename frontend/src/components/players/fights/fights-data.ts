import type { Fights, GunPick, MapFights, Player, Share } from '@/api/generated'
import { Side } from '@/api/generated'
import type { Pair } from '@/components/shared/charts/pair-counts'
import {
  countText,
  GREY_UNDER,
  isSmall,
  percentOf,
  percentText,
  solid,
  xOfN,
} from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { pairCard, shareCard } from '@/lib/stats/tip-cards'
import { SIDE_LABEL } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

export type Fought = Player & { fights: Fights }

export const isFought = (p: Player): p is Fought => !!p.fights && p.fights.rounds > 0

export const fought = (players: Player[]): Fought[] => players.filter(isFought)

export const detailMaps = (p: Player) => p.maps.reduce((n, m) => n + m.won.total, 0)

export const kd = (f: Pick<Fights, 'kills' | 'deaths'>) => f.kills / Math.max(f.deaths, 1)
export const kdText = (f: Pick<Fights, 'kills' | 'deaths'>) => kd(f).toFixed(2)
export const perMap = (f: Pick<Fights, 'kills' | 'deaths' | 'assists'>, maps: number) =>
  [f.kills, f.deaths, f.assists].map((n) => (n / Math.max(maps, 1)).toFixed(1))
export const totalsCard = ({ name, totals }: Player): TipCard => ({
  title: name,
  sub: 'Totals, every map',
  count: unitCount(totals.maps, 'maps'),
  rows: [
    { name: 'Kills', value: countText(totals.kills) },
    { name: 'Deaths', value: countText(totals.deaths) },
    { name: 'Assists', value: countText(totals.assists) },
    { name: 'Ultimate orbs', value: countText(totals.orbs) },
  ],
})
export const perRound = (f: Fights) => Math.round(f.damage / Math.max(f.rounds, 1))

const ofRounds = (s: Share) => `${countText(s.count)}/${countText(s.total)}`

const MAP_MIN = 3

export function bestWorst(maps: MapFights[]): { best?: MapFights; worst?: MapFights } {
  const ranked = maps
    .filter((m) => m.won.total >= MAP_MIN)
    .sort((a, b) => kd(b.fights) - kd(a.fights) || a.map.localeCompare(b.map))
  return ranked.length < 2 ? {} : { best: ranked[0], worst: ranked.at(-1) }
}

export function strongSide(p: Player): Side | undefined {
  const [atk, def] = [Side.attacker, Side.defender].map((s) => p.sides.find((x) => x.side === s))
  if (!atk || !def) return undefined
  return kd(atk.fights) >= kd(def.fights) ? Side.attacker : Side.defender
}

export const KIND_WORD: Record<string, string> = {
  rifle: 'rifle rounds',
  pistol: 'pistol rounds',
  sniper: 'sniper rounds',
}

export const gunsOf = (p: Player, kind: GunPick['kind']) => p.guns.filter((g) => g.kind === kind)

export const snipersOf = (p: Player): GunPick[] => {
  const guns = gunsOf(p, 'sniper')
  const total = guns.reduce((n, g) => n + g.rounds.count, 0)
  return guns.map((g) => ({ ...g, rounds: { count: g.rounds.count, total } }))
}

const STANDARD_PISTOLS = ['classic', 'ghost']
const PISTOL_SHARE = 5

export const specialPistols = (p: Player) =>
  gunsOf(p, 'pistol').filter(
    (g) => !STANDARD_PISTOLS.includes(g.weapon) && percentOf(g.rounds) >= PISTOL_SHARE,
  )

export type Style = { key: string; label: string; why: string }

const SNIPER_SHARE = 10
const ALONE_SHARE = 25
const CLUTCH_MIN = 10

const sniperRounds = (p: Player) => snipersOf(p)[0]?.rounds.total ?? 0

const sniperShare = (p: Fought) =>
  p.fights.rounds ? Math.round((100 * sniperRounds(p)) / p.fights.rounds) : 0

export function snipersFirst(players: Fought[]): Fought[] {
  const place = (p: Fought) => (sniperShare(p) >= SNIPER_SHARE ? sniperRounds(p) : 0)
  return players.toSorted((a, b) => place(b) - place(a))
}

export function styles(players: Fought[]): Map<string, Style[]> {
  const out = new Map<string, Style[]>(players.map((p) => [p.name, []]))
  const top = (score: (p: Fought) => number | undefined) =>
    players
      .flatMap((p) => {
        const s = score(p)
        return s === undefined ? [] : [{ p, s }]
      })
      .sort((a, b) => b.s - a.s)[0]
  const lead = top((p) => (detailMaps(p) >= GREY_UNDER ? kd(p.fights) : undefined))
  if (lead)
    out.get(lead.p.name)!.push({
      key: 'lead',
      label: 'Leads the team',
      why: `${lead.p.fights.kills} kills and ${lead.p.fights.deaths} deaths in ${detailMaps(lead.p)} maps, the best on the team`,
    })
  const entry = top((p) => percentOf(p.fights.first_kills))
  if (entry)
    out.get(entry.p.name)!.push({
      key: 'entry',
      label: 'Opens rounds',
      why: `First kill of the round in ${ofRounds(entry.p.fights.first_kills)} rounds, the most on the team`,
    })
  players.forEach((p) => {
    const rounds = sniperRounds(p)
    if (sniperShare(p) >= SNIPER_SHARE)
      out.get(p.name)!.push({
        key: 'sniper',
        label: 'Sniper',
        why: `A sniper rifle in ${ofRounds({ count: rounds, total: p.fights.rounds })} rounds`,
      })
  })
  const alone = top((p) => (solid(p.lurks?.rounds) ? percentOf(p.lurks!.rounds) : undefined))
  if (alone && alone.s >= ALONE_SHARE)
    out.get(alone.p.name)!.push({
      key: 'alone',
      label: 'Plays alone',
      why: `Away from the other attackers in ${ofRounds(alone.p.lurks!.rounds)} attack rounds, the most on the team`,
    })
  const clutch = top((p) =>
    p.fights.clutches.total >= CLUTCH_MIN ? percentOf(p.fights.clutches) : undefined,
  )
  if (clutch)
    out.get(clutch.p.name)!.push({
      key: 'clutch',
      label: 'Clutch player',
      why: `Won ${ofRounds(clutch.p.fights.clutches)} rounds as the last alive, the best rate on the team`,
    })
  const anchor = top((p) => percentOf(p.fights.survived))
  if (anchor)
    out.get(anchor.p.name)!.push({
      key: 'survivor',
      label: 'Stays alive',
      why: `Alive at the end of ${ofRounds(anchor.p.fights.survived)} rounds, the most on the team`,
    })
  return out
}

const SIDE_LOOK: Record<Side, string> = {
  [Side.attacker]: 'bg-side-1',
  [Side.defender]: 'bg-side-2',
}

type SideCardOptions = { sub?: string; unit?: string; hint?: string }

export function sideCard(
  title: string,
  pick: (f: Fights) => Share,
  p: Pick<Fought, 'fights' | 'sides'>,
  { sub, unit = 'rounds', hint }: SideCardOptions = {},
): TipCard {
  const share = pick(p.fights)
  if (p.sides.length < 2) return shareCard(title, share, { sub, unit, hint })
  const sides = p.sides.map(({ side, fights }) => ({
    name: SIDE_LABEL[side],
    share: pick(fights),
    look: SIDE_LOOK[side],
  }))
  return {
    ...pairCard(title, sides, { sub, unit, hint }),
    value: percentText(share),
    count: xOfN(share, unit),
    few: isSmall(share),
  }
}

export function mapRows(players: Fought[]): string[] {
  const n = new Map<string, number>()
  players.forEach((p) => p.maps.forEach((m) => n.set(m.map, (n.get(m.map) ?? 0) + m.won.total)))
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([m]) => m)
}

export const tradeNames = (players: Fought[], roster: Fought[]): string[] =>
  [...new Set([...players, ...roster].map((p) => p.name))].filter((name) =>
    players.some((p) => p.name === name || tradePair(roster, p.name, name)),
  )

export function tradePair(roster: Fought[], player: string, mate: string): Pair | undefined {
  const [left, right] = [traded(roster, mate, player), traded(roster, player, mate)]
  return player !== mate && left.count + right.count > 0 ? { left, right } : undefined
}

function traded(roster: Fought[], died: string, by: string): Share {
  const p = roster.find((x) => x.name === died)
  const found = p?.trades.find((t) => t.teammate === by)
  return found?.traded ?? { count: 0, total: p?.fights.deaths ?? 0 }
}
