import { expect, it } from 'vitest'
import { VetoAction, VetoWho } from '@/api/generated'
import { habitAt, inOurWords, mapsAt, namedAt, seriesOf, turnsOf } from '@/lib/veto/room'

const POOL = ['ascent', 'breeze', 'haven', 'lotus', 'split', 'summit', 'sunset']
const plan = [
  { step: 1, who: VetoWho.team, action: VetoAction.ban, map: 'breeze', shown: ['breeze', 'lotus'] },
  {
    step: 2,
    who: VetoWho.opponent,
    action: VetoAction.ban,
    map: 'ascent',
    shown: ['ascent', 'lotus'],
  },
  { step: 3, who: VetoWho.team, action: VetoAction.pick, map: 'split', shown: ['split', 'lotus'] },
  {
    step: 5,
    who: VetoWho.both,
    action: VetoAction.decider,
    map: 'haven',
    shown: ['haven', 'lotus'],
  },
]
const share = (count: number) => ({ count, total: 10 })
const lotus = {
  map: 'lotus',
  bans: share(5),
  first_bans: share(3),
  picks: share(2),
  decider: share(1),
}

it('bans, bans, picks, picks, bans, bans, and the last map is left over', () => {
  const turns = turnsOf(POOL, ['haven', 'unknown', 'ascent'], VetoWho.opponent)
  expect(turns.map((t) => t.action).join(' ')).toBe('ban ban pick pick ban ban decider')
  expect(turns.map((t) => t.who).join(' ')).toBe('opponent team opponent team opponent team both')
  expect(turns.map((t) => t.map)).toEqual(['haven', 'ascent', ...Array(5).fill(undefined)])
  expect(turnsOf(POOL, POOL.slice(0, 6), VetoWho.team)[6].map).toBe('sunset')
  expect(turnsOf(POOL, POOL, VetoWho.team)[6].map).toBe('sunset')
})

it('shows what fits the step: first bans, picks, then all bans', () => {
  const turns = turnsOf(POOL, [], VetoWho.team)
  expect(turns.map((t) => habitAt(t, lotus)?.count)).toEqual([3, 3, 2, 2, 5, 5, 1])
  expect(habitAt(turns[0])).toBeUndefined()
})

it('names a likely map from the plan, but none for the second bans', () => {
  const turns = turnsOf(POOL, [], VetoWho.team)
  expect(mapsAt(turns, plan)).toEqual([
    'breeze',
    'ascent',
    'split',
    undefined,
    undefined,
    undefined,
    'haven',
  ])
  expect(namedAt(turns[0], plan)).toEqual(['breeze', 'lotus'])
  expect(namedAt(turns[4], plan)).toEqual([])
})

it('never gives one map to two steps, also while an older plan is still shown', () => {
  const maps = mapsAt(turnsOf(POOL, ['haven', 'split'], VetoWho.team), plan)
  expect(maps).toEqual(['haven', 'split', 'lotus', undefined, undefined, undefined, undefined])
})

it('names the maps they play with their place, also when one of them has no name yet', () => {
  expect(seriesOf(turnsOf(POOL, [], VetoWho.team), plan)).toEqual([
    { map: 'split', who: VetoWho.team, place: 1 },
    { map: 'haven', who: VetoWho.both, place: 3 },
  ])
  const played = seriesOf(turnsOf(POOL, POOL.slice(0, 6), VetoWho.opponent))
  expect(played.map((s) => [s.map, s.who, s.place])).toEqual([
    ['haven', 'opponent', 1],
    ['lotus', 'team', 2],
    ['sunset', 'both', 3],
  ])
})

it('turns the plan around when the opponent bans first', () => {
  expect(inOurWords(plan, VetoWho.team)).toEqual(plan)
  expect(inOurWords(plan, VetoWho.opponent).map((s) => s.who)).toEqual([
    'opponent',
    'team',
    'opponent',
    'both',
  ])
  expect(inOurWords(undefined, VetoWho.team)).toEqual([])
})
