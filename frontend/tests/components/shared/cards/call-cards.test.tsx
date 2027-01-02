import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { CallCards, cardsOf } from '@/components/shared/cards/call-cards'
import { teamTarget } from '@/lib/nav/nav'

type LinkProps = { to: string; 'aria-label': string }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, 'aria-label': label }: LinkProps) => <a href={to} aria-label={label} />,
}))

const group = (name: string, ids: string) => ({
  name,
  calls: [...ids].map((id) => ({
    id,
    page: teamTarget('cloud9', 'players'),
    title: `Call ${id}`,
    value: '51%',
    sample: '71/138',
  })),
})
const cards = (...groups: ReturnType<typeof group>[]) =>
  cardsOf(groups).map((g) => `${g.name}: ${g.calls.map((c) => c.id).join('')}`)

const scrollTo = vi.fn(function (this: Element, { left = 0 }: ScrollToOptions) {
  this.scrollLeft = left
})
Object.assign(Element.prototype, { scrollTo })
vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(100)
vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(400)

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  scrollTo.mockClear()
  vi.useRealTimers()
  delete document.documentElement.dataset.motion
})

const threeCards = () => {
  render(<CallCards groups={[group('A', 'abc'), group('B', 'd'), group('C', 'e')]} />)
  return screen.getByRole('list', { name: 'A' })
}

const settle = (track: HTMLElement) => {
  fireEvent.scroll(track)
  return track.scrollLeft
}

it('gives each of three categories one card', () => {
  expect(cards(group('A', 'abc'), group('B', 'd'), group('C', 'e'))).toEqual([
    'A: abc',
    'B: d',
    'C: e',
  ])
})

it('splits the fullest category while there are fewer than three', () => {
  expect(cards(group('A', 'a'), group('B', ''), group('C', 'bcd'))).toEqual([
    'A: a',
    'C: bd',
    'C: c',
  ])
  expect(cards(group('A', ''), group('B', 'abcd'))).toEqual(['B: ad', 'B: b', 'B: c'])
  expect(cards(group('B', 'ab'))).toEqual(['B: a', 'B: b'])
  expect(cardsOf([group('A', 'a'), group('B', 'bcd')]).map((g) => g.label)).toEqual([
    'A',
    'B 1',
    'B 2',
  ])
})

it('keeps two categories on two cards when asked for two', () => {
  const two = cardsOf([group('A', 'abc'), group('B', 'de')], 2)
  expect(two.map((g) => g.label)).toEqual(['A', 'B'])
})

it('swaps the calls of one card, going round at both ends', () => {
  const track = threeCards()
  const press = (which: string) => {
    fireEvent.click(screen.getByRole('button', { name: `${which} call, A` }))
    return [track.scrollLeft, settle(track)]
  }
  expect([press('Previous'), press('Next'), press('Next')]).toEqual([
    [200, 200],
    [300, 0],
    [100, 100],
  ])
  expect(screen.queryByRole('button', { name: 'Next call, B' })).toBeNull()
})

it('counts a second press while the card is still moving', () => {
  threeCards()
  const next = screen.getByRole('button', { name: 'Next call, A' })
  fireEvent.click(next)
  fireEvent.click(next)
  expect(scrollTo.mock.calls.map(([to]) => to.left)).toEqual([100, 200])
})

const wait = (track: HTMLElement) => {
  act(() => vi.advanceTimersByTime(8000))
  return settle(track)
}

it('moves on every 8 s until the coach presses an arrow', () => {
  const track = threeCards()
  expect([wait(track), wait(track), wait(track), wait(track)]).toEqual([100, 200, 0, 100])
  fireEvent.click(screen.getByRole('button', { name: 'Next call, A' }))
  settle(track)
  expect([wait(track), wait(track)]).toEqual([200, 200])
})

it('keeps still under the focus, in a hidden tab and with less motion', () => {
  const focused = threeCards()
  screen.getByRole('button', { name: 'Next call, A' }).focus()
  expect(wait(focused)).toBe(0)
  cleanup()
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  expect(wait(threeCards())).toBe(0)
  hidden.mockRestore()
  cleanup()
  document.documentElement.dataset.motion = 'reduce'
  expect(wait(threeCards())).toBe(0)
})

it('stops after a sideways swipe, not after a page scroll that starts on the card', () => {
  const drag = (clientX: number, clientY: number) => {
    const track = threeCards()
    fireEvent.pointerDown(track, { clientX: 200, clientY: 200 })
    fireEvent.touchEnd(track, { changedTouches: [{ clientX, clientY }] })
    const place = wait(track)
    cleanup()
    return place
  }
  expect([drag(60, 180), drag(180, 60)]).toEqual([0, 100])
})

it('opens the page of the call', () => {
  threeCards()
  const link = screen.getByRole('link', { name: 'Call d' })
  expect(link.getAttribute('href')).toBe('/teams/$team/players')
})

it('draws a bar under a share, also with few cases, and a plain line without one', () => {
  const shares = [{ count: 71, total: 138 }, { count: 2, total: 5 }, undefined]
  const groups = shares.map((share, i) => ({
    name: `${i}`,
    calls: group('A', 'a').calls.map((c) => ({ ...c, share })),
  }))
  render(<CallCards groups={groups} />)
  const bars = groups.map(({ name }) =>
    Boolean(screen.getByRole('list', { name }).querySelector('[data-bar]')),
  )
  expect(bars).toEqual([true, true, false])
})
