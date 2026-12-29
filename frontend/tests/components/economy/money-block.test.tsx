import { keepPreviousData } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { HabitsParams, MapRecord, Money } from '@/api/generated'

const { asked, answers, state } = vi.hoisted(() => ({
  asked: [] as (HabitsParams | undefined)[],
  answers: {} as Record<string, Money[]>,
  state: { options: {} as object, stale: false },
}))
const url = await vi.hoisted(async () => {
  const { create } = await import('zustand')
  return create<Record<string, unknown>>(() => ({}))
})
type Go = { search: (now: object) => Record<string, unknown> }
const go = ({ search }: Go) => url.setState(search(url.getState()), true)

vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useHabits: (_: string, params?: HabitsParams, options: object = {}) => {
    asked.push(params)
    state.options = options
    return {
      isPlaceholderData: state.stale,
      data: { status: 200, data: { money: answers[params?.map ?? ''] } },
    }
  },
}))
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => go }))
vi.mock('@/hooks/use-teams', () => ({
  usePageSearch: () => url(),
  useTeamList: () => ({ name: () => 'Cloud9' }),
}))

import { MoneyBlock } from '@/components/economy/money-block'

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}

const credits = (first: number, middle: number) => ({
  by_round: Array.from({ length: 12 }, (_, i) => first + 100 * i),
  middle,
})
const beside = (name: string | null, middle: number, maps = 100) => ({
  name,
  maps,
  gear: { ...credits(20_000, middle), clear: true },
  left: { ...credits(9_000, 9_000), clear: false },
})
const money = (side: Money['side'], maps: number, leagues: Money['leagues']): Money => ({
  side,
  maps,
  rounds: maps * 14,
  maps_by_round: Array(12).fill(maps),
  gear: credits(18_000, 21_500),
  left: credits(8_000, 8_900),
  leagues,
})
const both = [beside(null, 23_700), beside('VCT Americas', 23_000)]
const maps = [
  { map: 'haven', detail: 2 },
  { map: 'lotus', detail: 9 },
  { map: 'icebox', detail: 0 },
] as MapRecord[]

beforeEach(() => {
  asked.length = 0
  state.stale = false
  url.setState({}, true)
  answers[''] = [
    money(null, 45, both),
    money('attacker', 45, [beside(null, 21_500), beside('VCT Americas', 21_000)]),
  ]
  answers.haven = [money(null, 2, [beside(null, 23_700)])]
})
afterEach(cleanup)

const show = () => render(<MoneyBlock team="cloud9" window="all" maps={maps} />)
const caption = () => screen.getByText(/^Rounds 4 to 11: /).textContent
const round = (n: number) => screen.getByRole('img', { name: new RegExp(`^Round ${n}\\. `) })
const marks = (n: number) => {
  const [, drawn, ...number] = round(n).firstElementChild?.children ?? []
  return [...(drawn?.children ?? []), ...number] as HTMLElement[]
}
const press = (group: string, name: string) =>
  fireEvent.click(within(screen.getByRole('group', { name: group })).getByRole('button', { name }))

it('opens on gear over all maps and both sides, next to every match', () => {
  show()
  expect(caption()).toBe('Rounds 4 to 11: 21,500, the league 23,700')
  expect(screen.getByText('45 maps')).toBeTruthy()
  expect(screen.getByText('Cloud9').parentElement?.parentElement?.textContent).toMatch(
    /^Cloud9League/,
  )
  expect(screen.getAllByRole('img', { name: /^Round \d+\. / })).toHaveLength(12)
  expect(round(10).dataset.tip).toBe(
    'Round 10\nGear value: 18,900\n2,000 less than the league (20,900)\n45 maps, the league 100 maps',
  )
  expect(screen.queryByText(/^Faded/)).toBeNull()
  expect(asked.at(-1)).toEqual({ window: 'all', map: undefined })
})

it('hangs a round below the league line or stands it above, by its gap', () => {
  answers[''] = [money(null, 45, [beside(null, 23_700)])]
  answers[''][0].gear.by_round[1] = 21_100
  show()
  const [below, league, team, gap] = marks(3)
  expect([below.style.top, league.style.top, team.style.top].map(parseFloat)).toEqual([
    expect.closeTo(100 / 3),
    expect.closeTo(100 / 3),
    expect.closeTo(100),
  ])
  expect(parseFloat(below.style.height)).toBeCloseTo(200 / 3)
  expect(gap.textContent).toBe('-2.0k')
  const [above, , over, more] = marks(2)
  expect([above.style.top, over.style.top].map(parseFloat)).toEqual([0, 0])
  expect(parseFloat(above.style.height)).toBeCloseTo(100 / 3)
  expect(more.textContent).toBe('+1.0k')
  expect(within(round(3)).getByText('18.2k')).toBeTruthy()
})

it('leaves a small gap small', () => {
  answers[''] = [money(null, 45, [beside(null, 23_700)])]
  answers[''][0].gear.by_round = answers[''][0].leagues[0].gear.by_round.map((v) => (v ?? 0) - 200)
  show()
  expect(parseFloat(marks(6)[0].style.height)).toBeCloseTo(20)
})

it('writes only the widest gap on a phone', () => {
  answers[''] = [money(null, 45, [beside(null, 23_700)])]
  answers[''][0].gear.by_round[4] = 15_000
  show()
  const onPhone = (n: number) => !marks(n)[3].className.includes('max-sm:hidden')
  expect(Array.from({ length: 12 }, (_, i) => i + 1).filter(onPhone)).toEqual([5])
})

it('follows the side, what is shown and the league', () => {
  show()
  press('League', 'VCT Americas')
  expect(caption()).toBe('Rounds 4 to 11: 21,500, VCT Americas 23,000')
  press('Side', 'Attack')
  expect(caption()).toBe('Rounds 4 to 11: 21,500, VCT Americas 21,000')
  expect(screen.getByText(/^Round of their attack half/).textContent).toMatch(/gear value in it$/)
  press('Show', 'Credits left')
  expect(caption()).toBe('Rounds 4 to 11: 8,900, VCT Americas 9,000')
  expect(round(1).dataset.tip).toMatch(
    /^Round 1\nCredits left: 8,000\n1,000 less than VCT Americas/,
  )
})

it('asks for one map, fades its few games, and lets go of a map or league that is not there', () => {
  const { rerender } = show()
  press('League', 'VCT Americas')
  fireEvent.click(screen.getByRole('button', { name: /^Edit map/ }))
  const listed = screen.getAllByRole('option').map((o) => o.textContent)
  expect(listed).toEqual(['All', 'Lotus9 maps', 'Haven2 maps'])
  fireEvent.click(screen.getByRole('option', { name: /Haven/ }))
  expect(asked.at(-1)).toEqual({ window: 'all', map: 'haven' })
  expect(screen.queryByRole('group', { name: 'League' })).toBeNull()
  expect(caption()).toBe('Rounds 4 to 11: 21,500, the league 23,700')
  expect(marks(1)[0].parentElement?.className).toContain('opacity-few')
  expect(marks(1)).toHaveLength(3)
  expect(screen.getByText('Faded: fewer than 8 maps')).toBeTruthy()
  rerender(<MoneyBlock team="cloud9" window="2024" maps={[maps[1]]} />)
  expect(asked.at(-1)).toEqual({ window: '2024', map: undefined })
})

it('shows the league alone in a round nobody played', () => {
  const part = money('attacker', 9, [beside(null, 21_500)])
  part.gear.by_round = [...part.gear.by_round.slice(0, 3), ...Array(9).fill(null)]
  part.gear.middle = null
  part.maps_by_round = [9, 9, 9, ...Array(9).fill(0)]
  answers[''] = [part]
  url.setState({ moneySide: 'attacker' }, true)
  show()
  expect(caption()).toBe('Rounds 4 to 11: not played, the league 21,500')
  expect(marks(3)).toHaveLength(4)
  expect(marks(4)).toHaveLength(1)
  expect(round(4).dataset.tip).toBe('Round 4\nNot played\nThe league: 20,300, 100 maps')
  expect(screen.queryByText(/^Faded/)).toBeNull()
})

it('keeps the old answer and fades alone while a new map loads', () => {
  state.stale = true
  const { container } = show()
  expect(container.querySelector('section')?.getAttribute('aria-busy')).toBe('true')
  expect(state.options).toEqual({
    query: { placeholderData: keepPreviousData, meta: { ownFade: true } },
  })
})

it('keeps its choices in the address and leaves the usual ones out', () => {
  url.setState({ window: 'all' }, true)
  show()
  press('Side', 'Attack')
  press('Show', 'Credits left')
  press('League', 'VCT Americas')
  expect(url.getState()).toEqual({
    window: 'all',
    money: 'left',
    moneySide: 'attacker',
    moneyLeague: 'own',
  })
  press('Side', 'Both sides')
  press('Show', 'Gear value')
  press('League', 'All matches')
  expect(Object.values(url.getState()).filter(Boolean)).toEqual(['all'])
})

it('opens a shared address on the same view', () => {
  url.setState({ money: 'left', moneySide: 'attacker', moneyLeague: 'own' }, true)
  show()
  expect(caption()).toBe('Rounds 4 to 11: 8,900, VCT Americas 9,000')
  const side = within(screen.getByRole('group', { name: 'Side' }))
  expect(side.getByRole('button', { name: 'Attack' }).getAttribute('aria-pressed')).toBe('true')
})

it('reads an address it does not know as the usual view', () => {
  url.setState({ money: 'gold', moneySide: 'up', moneyMap: 'dust', moneyLeague: 'x' }, true)
  show()
  expect(caption()).toBe('Rounds 4 to 11: 21,500, the league 23,700')
  expect(asked.at(-1)).toEqual({ window: 'all', map: undefined })
})

it('says so when no round of a map could be counted', () => {
  answers.haven = []
  url.setState({ moneyMap: 'haven' }, true)
  show()
  expect(screen.getByText('No rounds to show here.')).toBeTruthy()
  expect(screen.getByRole('button', { name: /^Edit map.*Haven/ })).toBeTruthy()
})

it('draws nothing for a window without round detail', () => {
  const { container } = render(<MoneyBlock team="cloud9" maps={[maps[2]]} />)
  expect(container.innerHTML).toBe('')
})
