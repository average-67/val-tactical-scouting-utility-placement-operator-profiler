import type { Fights, GunPick, MapFights, Player, Share } from '@/api/generated'
import { Side } from '@/api/generated'
import { percentOf, solid } from '@/lib/stats/shapes'

export type Fought = Player & { fights: Fights }

export const fought = (players: Player[]): Fought[] =>
  players.filter((p): p is Fought => !!p.fights && p.fights.rounds > 0)

// kills for each death, two decimals; deaths 0 counts as 1
export const kd = (f: Fights) => f.kills / Math.max(f.deaths, 1)
export const kdText = (f: Fights) => kd(f).toFixed(2)
export const perRound = (f: Fights) => Math.round(f.damage / Math.max(f.rounds, 1))

const MAP_MIN = 3 // maps on a map before it can be a player's best or hardest

// the maps with the best and the worst kills per death, from MAP_MIN maps on it
export function bestWorst(maps: MapFights[]): { best?: MapFights; worst?: MapFights } {
  const ranked = maps
    .filter((m) => m.won.total >= MAP_MIN)
    .sort((a, b) => kd(b.fights) - kd(a.fights) || a.map.localeCompare(b.map))
  return ranked.length < 2 ? {} : { best: ranked[0], worst: ranked.at(-1) }
}

// the side with more kills per death, when both sides have rounds
export function strongSide(p: Player): Side | undefined {
  const [atk, def] = [Side.attacker, Side.defender].map((s) => p.sides.find((x) => x.side === s))
  if (!atk || !def) return undefined
  return kd(atk.fights) >= kd(def.fights) ? Side.attacker : Side.defender
}

export const gunsOf = (p: Player, kind: GunPick['kind']) => p.guns.filter((g) => g.kind === kind)

export type Style = { key: string; label: string; why: string }

const SNIPER_SHARE = 10 // % of his rounds with a sniper rifle to call him the team's sniper
const ALONE_SHARE = 25 // % of attack rounds far from the others to say he plays alone
const CLUTCH_MIN = 10 // last-alive rounds before a clutch rate counts

// plain labels for how each player plays, each from one number and only for the team's leader
export function styles(players: Fought[]): Map<string, Style[]> {
  const out = new Map<string, Style[]>(players.map((p) => [p.name, []]))
  const top = (score: (p: Fought) => number | undefined) =>
    players
      .flatMap((p) => {
        const s = score(p)
        return s === undefined ? [] : [{ p, s }]
      })
      .sort((a, b) => b.s - a.s)[0]
  const entry = top((p) => percentOf(p.fights.first_kills))
  if (entry)
    out.get(entry.p.name)!.push({
      key: 'entry',
      label: 'Opens rounds',
      why: `First kill of the round in ${entry.p.fights.first_kills.count} of ${entry.p.fights.first_kills.total} rounds, the most on the team`,
    })
  players.forEach((p) => {
    const rounds = gunsOf(p, 'sniper').reduce((n, g) => n + g.rounds.count, 0)
    if (p.fights.rounds && (100 * rounds) / p.fights.rounds >= SNIPER_SHARE)
      out.get(p.name)!.push({
        key: 'sniper',
        label: 'Sniper',
        why: `A sniper rifle in ${rounds} of ${p.fights.rounds} rounds`,
      })
  })
  const alone = top((p) => (solid(p.lurks?.rounds) ? percentOf(p.lurks!.rounds) : undefined))
  if (alone && alone.s >= ALONE_SHARE)
    out.get(alone.p.name)!.push({
      key: 'alone',
      label: 'Plays alone',
      why: `Away from the other attackers in ${alone.p.lurks!.rounds.count} of ${alone.p.lurks!.rounds.total} attack rounds, the most on the team`,
    })
  const clutch = top((p) =>
    p.fights.clutches.total >= CLUTCH_MIN ? percentOf(p.fights.clutches) : undefined,
  )
  if (clutch)
    out.get(clutch.p.name)!.push({
      key: 'clutch',
      label: 'Clutch player',
      why: `Won ${clutch.p.fights.clutches.count} of ${clutch.p.fights.clutches.total} rounds as the last alive, the best rate on the team`,
    })
  const anchor = top((p) => percentOf(p.fights.survived))
  if (anchor)
    out.get(anchor.p.name)!.push({
      key: 'survivor',
      label: 'Stays alive',
      why: `Alive at the end of ${anchor.p.fights.survived.count} of ${anchor.p.fights.survived.total} rounds, the most on the team`,
    })
  return out
}

// every map any player played, most player-maps first
export function mapRows(players: Fought[]): string[] {
  const n = new Map<string, number>()
  players.forEach((p) => p.maps.forEach((m) => n.set(m.map, (n.get(m.map) ?? 0) + m.won.total)))
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([m]) => m)
}

export type TradeRow = { name: string; cells: (Share | undefined)[] }

// Rows: the player who died. Columns: the teammate who traded him. The diagonal and any pair without a record are empty.
export function tradeGrid(players: Player[]): { cols: string[]; rows: TradeRow[] } {
  const cols = [
    ...new Set([
      ...players.map((p) => p.name),
      ...players.flatMap((p) => p.trades.map((t) => t.teammate)),
    ]),
  ]
  const rows = players.map((p) => ({
    name: p.name,
    cells: cols.map((c) =>
      c === p.name ? undefined : p.trades.find((t) => t.teammate === c)?.traded,
    ),
  }))
  return { cols, rows }
}
