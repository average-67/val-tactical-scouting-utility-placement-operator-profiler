import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { VetoAction, VetoWho } from '@/api/generated'
import { useVetoPlay } from '@/hooks/data/use-veto-play'

type On = { query: { enabled: boolean } }

const POOL = ['ascent', 'bind', 'corrode', 'haven', 'icebox', 'lotus', 'sunset']
const here = vi.hoisted(() => ({
  search: {},
  waiting: '',
  pool: [] as string[],
  asked: [] as unknown[],
}))
vi.mock('@/hooks/data/use-teams', () => ({ usePageSearch: () => here.search }))
vi.mock('@/api/generated', async (original) => {
  const answer = (of: string, on: On, data: unknown) => ({
    isPending: !on.query.enabled || here.waiting === of,
    data: on.query.enabled && here.waiting !== of ? { status: 200, data } : undefined,
  })
  return {
    ...(await original<object>()),
    useVeto: (team: string, _: object, on: On) =>
      answer(`veto of ${team}`, on, { pool: ['pearl'], maps: [{ map: `habits of ${team}` }] }),
    useVetoPlan: (team: string, asked: { gone: string[] }, on: On) => {
      here.asked.push([team, asked.gone, on.query.enabled])
      return answer(`plan of ${team}`, on, {
        pool: here.pool,
        order: [{ step: 3, who: 'team', action: 'pick', map: 'lotus', shown: ['lotus'] }],
        readiness: [{ map: `notes of ${team}` }],
      })
    },
  }
})

const play = (opponent?: string) => renderHook(() => useVetoPlay('c9', opponent)).result.current

beforeEach(() => Object.assign(here, { search: {}, waiting: '', pool: POOL, asked: [] }))

it('asks the plan of the team that bans first, and tells it in our words', () => {
  here.search = { first: 'opponent', gone: 'ascent,nowhere' }
  const { turns, order, series, gone, ours, theirs, notes } = play('sen')
  expect(here.asked).toContainEqual(['sen', ['ascent'], true])
  expect(gone).toEqual(['ascent'])
  expect(turns[0]).toMatchObject({ who: VetoWho.opponent, action: VetoAction.ban, map: 'ascent' })
  expect(order[0].who).toBe(VetoWho.opponent)
  expect(series).toEqual([{ map: 'lotus', who: VetoWho.opponent, place: 1 }])
  expect([ours[0].map, theirs[0].map]).toEqual(['habits of c9', 'habits of sen'])
  expect(notes[0].map).toBe('notes of c9')
})

it('waits for the maps, not for the plan of a team that was just put first', () => {
  here.waiting = 'plan of c9'
  expect(play('sen').pending).toBe(true)
  Object.assign(here, { search: { first: 'opponent' }, waiting: 'plan of sen' })
  const { pending, failed, pool, series } = play('sen')
  expect({ pending, failed, pool, series }).toEqual({
    pending: false,
    failed: false,
    pool: POOL,
    series: [],
  })
})

it('plays the maps of our own veto when the plan names none', () => {
  here.pool = []
  expect(play('sen').pool).toEqual(['pearl'])
})

it('asks nothing without an opponent', () => {
  play()
  expect(here.asked).toEqual([
    ['c9', [], false],
    ['c9', [], false],
  ])
})
