import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  search: {} as Record<string, string | undefined>,
  held: 3,
  asked: undefined as string | undefined,
  kills: {
    all: { vandal: 40, phantom: 20, judge: 10 },
    cup: { vandal: 15, phantom: 3 },
  } as Record<string, Record<string, number>>,
}))

vi.mock('@tanstack/react-router', () => ({
  useNavigate:
    () =>
    ({ search }: { search: (s: object) => typeof state.search }) => {
      state.search = search(state.search)
    },
}))
vi.mock('@/hooks/data/use-teams', () => ({ usePageSearch: () => state.search }))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useMapsOperator: () => ({}),
  useOperator: (_team: string, p: { weapon: string }) => {
    state.asked = p.weapon
    const side = { count: state.held, total: 100 }
    return { data: { status: 200, data: { hold: { attacker: side, defender: side } } } }
  },
  useMapsFights: (_team: string, p: { window: string }) => ({
    data: {
      status: 200,
      data: {
        cells: Object.entries(state.kills[p.window]).map(([weapon, total]) => ({
          weapon,
          kind: 'kill',
          side: 'attacker',
          count: { count: 1, total },
          by: [],
        })),
      },
    },
  }),
}))

import { useGun } from '@/components/operator/guns/use-gun-map'

beforeEach(() => {
  state.search = { window: 'all', map: 'haven' }
  state.held = 3
})
const gun = () => renderHook(() => useGun('a')).result.current

it('starts on the main gun of a map where the Operator is rare, else on the Operator', () => {
  expect(gun().gun).toBe('vandal')
  state.held = 30
  expect(gun().gun).toBe('operator')
  state.search = { window: 'all' }
  expect(gun().gun).toBe('operator')
})

it('keeps a picked gun with few kills here, and never names its numbers after the Operator', () => {
  state.search = { ...state.search, weapon: 'odin' }
  state.held = 6
  expect(gun()).toMatchObject({ gun: 'odin', held: 'odin' })
  expect(state.asked).toBe('odin')
})

it('takes any gun with a picture on all maps, and the Operator for anything else', () => {
  state.search = { window: 'all', weapon: 'vandal', player: 'OXY' }
  expect(gun()).toMatchObject({ gun: 'vandal', held: undefined })
  state.search = { window: 'all', weapon: 'toString' }
  expect(gun().gun).toBe('operator')
})

it('makes the picked gun the one the whole page is about, and drops a holder filter it cannot use', () => {
  state.search = { ...state.search, weapon: 'judge', player: 'neT' }
  expect(gun()).toMatchObject({ gun: 'judge', held: 'judge' })
  expect(state.asked).toBe('judge')
  const { pick } = gun()
  act(() => void pick('vandal'))
  expect(state.search).toMatchObject({ weapon: 'vandal', player: undefined })
  expect(gun()).toMatchObject({ gun: 'vandal', held: undefined })
})

it('keeps the picked gun in a new window, unless it has too few kills there', () => {
  state.search = { ...state.search, weapon: 'phantom' }
  expect(gun().gun).toBe('phantom')
  state.search = { ...state.search, window: 'cup' }
  expect(gun().gun).toBe('vandal')
  state.search = { ...state.search, window: 'all' }
  expect(gun().gun).toBe('phantom')
})
