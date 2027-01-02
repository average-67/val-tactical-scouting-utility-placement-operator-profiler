import type {
  DetailPlayer,
  Fights,
  GunPick,
  MapFights,
  Player,
  Share,
  Totals,
} from '@/api/generated'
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

export const bigRounds = ({ multikills, rounds }: Totals): Share => ({
  count: multikills.reduce((n, m) => n + m.rounds.count, 0),
  total: rounds,
})

export const kd = (f: Pick<Fights, 'kills' | 'deaths'>) => f.kills / Math.max(f.deaths, 1)
export const kdText = (f: Pick<Fights, 'kills' | 'deaths'>) => kd(f).toFixed(2)
export const perMap = (f: Pick<Fights, 'kills' | 'deaths' | 'assists'>, maps: number) =>
  [f.kills, f.deaths, f.assists].map((n) => (n / Math.max(maps, 1)).toFixed(1))
export const totalsCard = ({ name, totals }: Player): TipCard => ({
  title: name,
  sub: 'Totals',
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
    .sort((a, b) => kd(b) - kd(a) || a.map.localeCompare(b.map))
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

export type Style = { key: string; label: string; why: string; share?: Share }

const SNIPER_SHARE = 10
const ALONE_SHARE = 25
const CLUTCH_MIN = 10

const sniperRounds = (p: Player) => snipersOf(p)[0]?.rounds.total ?? 0

const sniperShare = (p: Player) =>
  p.fights?.rounds ? Math.round((100 * sniperRounds(p)) / p.fights.rounds) : 0

export function snipersFirst(players: Player[]): Player[] {
  const place = (p: Player) => (sniperShare(p) >= SNIPER_SHARE ? sniperRounds(p) : 0)
  return players.toSorted((a, b) => place(b) - place(a))
}

export function styles(players: Player[]): Map<string, Style[]> {
  const out = new Map<string, Style[]>(players.map((p) => [p.name, []]))
  const seen = fought(players)
  const among = seen.length === players.length ? 'on the team' : 'of the players with round detail'
  const top = <P extends Player>(from: P[], score: (p: P) => number | undefined) =>
    from
      .flatMap((p) => {
        const s = score(p)
        return s === undefined ? [] : [{ p, s }]
      })
      .sort((a, b) => b.s - a.s)[0]
  const lead = top(players, (p) => (p.totals.maps >= GREY_UNDER ? kd(p.totals) : undefined))
  if (lead)
    out.get(lead.p.name)!.push({
      key: 'lead',
      label: 'Leads the team',
      why: `${countText(lead.p.totals.kills)} kills and ${countText(lead.p.totals.deaths)} deaths in ${lead.p.totals.maps} maps, the best on the team`,
    })
  const entry = top(seen, (p) => percentOf(p.fights.first_kills))
  if (entry)
    out.get(entry.p.name)!.push({
      key: 'entry',
      label: 'Opens rounds',
      share: entry.p.fights.first_kills,
      why: `First kill of the round in ${ofRounds(entry.p.fights.first_kills)} rounds, the most ${among}`,
    })
  seen.forEach((p) => {
    const rounds = sniperRounds(p)
    if (sniperShare(p) >= SNIPER_SHARE)
      out.get(p.name)!.push({
        key: 'sniper',
        label: 'Sniper',
        share: { count: rounds, total: p.fights.rounds },
        why: `A sniper rifle in ${ofRounds({ count: rounds, total: p.fights.rounds })} rounds`,
      })
  })
  const alone = top(seen, (p) => (solid(p.lurks?.rounds) ? percentOf(p.lurks!.rounds) : undefined))
  if (alone && alone.s >= ALONE_SHARE)
    out.get(alone.p.name)!.push({
      key: 'alone',
      label: 'Plays alone',
      share: alone.p.lurks!.rounds,
      why: `Away from the other attackers in ${ofRounds(alone.p.lurks!.rounds)} attack rounds, the most ${among}`,
    })
  const clutch = top(seen, (p) =>
    p.fights.clutches.total >= CLUTCH_MIN ? percentOf(p.fights.clutches) : undefined,
  )
  if (clutch)
    out.get(clutch.p.name)!.push({
      key: 'clutch',
      label: 'Clutch player',
      share: clutch.p.fights.clutches,
      why: `Won ${ofRounds(clutch.p.fights.clutches)} rounds as the last alive, the best rate ${among}`,
    })
  const anchor = top(players, (p) => percentOf(p.totals.survived))
  if (anchor)
    out.get(anchor.p.name)!.push({
      key: 'survivor',
      label: 'Stays alive',
      share: anchor.p.totals.survived,
      why: `Alive at the end of ${ofRounds(anchor.p.totals.survived)} rounds, the most on the team`,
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

export function mapRows(players: Player[]): string[] {
  const n = new Map<string, number>()
  players.forEach((p) => p.maps.forEach((m) => n.set(m.map, (n.get(m.map) ?? 0) + m.won.total)))
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([m]) => m)
}

export function tradePair(five: DetailPlayer[], player: string, mate: string): Pair | undefined {
  const [left, right] = [traded(five, mate, player), traded(five, player, mate)]
  return player !== mate && left && right ? { left, right } : undefined
}

function traded(five: DetailPlayer[], died: string, by: string): Share | undefined {
  const p = five.find((x) => x.name === died)
  const found = p?.trades.find((t) => t.teammate === by)
  return p && (found?.traded ?? { count: 0, total: p.deaths })
}
