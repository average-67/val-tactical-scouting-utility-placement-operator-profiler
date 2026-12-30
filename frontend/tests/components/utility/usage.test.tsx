import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const url = await vi.hoisted(async () => {
  const { create } = await import('zustand')
  return create<Record<string, unknown>>(() => ({}))
})
const page = vi.hoisted(() => ({ tab: 'matchup', answers: {} as Record<string, object> }))
type Go = { search: (now: object) => Record<string, unknown> }
type LinkProps = {
  to: string
  params: { team: string }
  search: Record<string, unknown>
  children?: ReactNode
}

vi.mock('@tanstack/react-router', () => ({
  useNavigate:
    () =>
    ({ search }: Go) =>
      url.setState(search(url.getState()), true),
  Link: ({ to, params, search, children, ...rest }: LinkProps) => (
    <a
      href={`${to.replace('$team', params.team)}?${new URLSearchParams(JSON.parse(JSON.stringify(search)))}`}
      {...rest}
    >
      {children}
    </a>
  ),
}))
vi.mock('@/api/generated', async (real) => ({
  ...(await real()),
  usePlayers: (team: string) => ({ data: { status: 200, data: page.answers[team] } }),
}))
vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s.toUpperCase(), options: [] }),
  useTeamOption: (slug: string) => ({ slug }),
  useRouteTeam: () => 'c9',
  usePageSearch: () => url(),
  useTab: () => page.tab,
}))
vi.mock('@/hooks/use-carried-search', () => ({
  useCarriedSearch: () => ({ map: 'lotus', vs: 'g2' }),
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))
vi.mock('@/components/shared/player-flag', () => ({ PlayerFlag: () => null }))

import { UsageBlock } from '@/components/utility/usage'
import { carryOpponent, useCarry } from '@/lib/nav/carry'

const answer = (name: string, maps: number, smokes: number) => {
  const utility = { maps, kinds: [{ kind: 'smoke', used: smokes, unused: maps }] }
  return { players: [{ name, agents: [{ agent: 'omen' }], utility }], utility }
}
const card = (team: string) =>
  within(screen.getByRole('heading', { name: team }).closest('section')!)

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  url.setState({ window: 'all' }, true)
  page.answers = { c9: answer('neT', 10, 600), g2: answer('valyn', 20, 800) }
})
afterEach(() => {
  cleanup()
  page.tab = 'matchup'
  carryOpponent()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('sets both teams side by side, each per map and with its own maps', () => {
  render(<UsageBlock team="c9" opponent="g2" />)
  expect(screen.getByRole('heading', { name: 'Who uses more utility?' })).toBeTruthy()
  expect(card('C9').getByText('Used per map').parentElement?.dataset.tip).toContain('10 maps')
  expect(card('C9').getByRole('link', { name: /Smokes/ }).dataset.tip).toBe(
    'Smokes\nUsed per map, by player\n60, 600 in 10 maps\nneT: 60, 10 maps',
  )
  expect(card('G2').getByRole('link', { name: /valyn/ }).dataset.tip).toBe(
    'valyn\nUsed per map\n20 maps\nSmokes: 40\nTotal: 40',
  )
})

it('says why a bar is faded, and only then', () => {
  render(<UsageBlock team="c9" />)
  expect(screen.queryByText(/^Faded/)).toBeNull()
  cleanup()
  page.answers.c9 = answer('neT', 7, 60)
  render(<UsageBlock team="c9" />)
  expect(screen.getByText('Faded: fewer than 8 maps')).toBeTruthy()
})

it('switches to what was left and keeps that in the address', () => {
  render(<UsageBlock team="c9" />)
  fireEvent.click(screen.getByRole('button', { name: 'Unused' }))
  expect(url.getState()).toEqual({ window: 'all', use: 'unused' })
  expect(screen.getByRole('heading', { name: /leave unused\?/ })).toBeTruthy()
  expect(screen.getByRole('link', { name: /Smokes/ }).textContent).toBe('1Smokes')
})

it('opens the utility page on a kind and the players page on a player, with the map', () => {
  url.setState({ window: 'all', map: 'lotus' }, true)
  render(<UsageBlock team="c9" opponent="g2" />)
  const href = (name: RegExp) => card('G2').getByRole('link', { name }).getAttribute('href')
  expect(href(/Smokes/)).toBe('/teams/g2/utility?window=all&kind=smoke')
  expect(href(/valyn/)).toBe('/teams/g2/players?window=all&player=valyn')
  expect(href(/^G2$/)).toContain('/teams/g2')
})

it('gives the map along when the card is about one', () => {
  render(<UsageBlock team="c9" map="bind" />)
  expect(screen.getByRole('link', { name: /neT/ }).getAttribute('href')).toBe(
    '/teams/c9/players?window=all&map=bind&player=neT',
  )
})

it('keeps the other team of the two as the enemy', () => {
  render(<UsageBlock team="c9" opponent="g2" />)
  fireEvent.click(card('G2').getByRole('link', { name: /Smokes/ }))
  expect(useCarry.getState().vs).toBe('c9')
  fireEvent.click(card('C9').getByRole('link', { name: /neT/ }))
  expect(useCarry.getState().vs).toBe('g2')
})

it('keeps side and pill on its own page, drops who and what, and goes up to the answer', () => {
  const up = vi.fn()
  vi.stubGlobal('scrollTo', up)
  vi.useFakeTimers()
  page.tab = 'utility'
  const picked = { agent: 'sova', player: 'v1c', ability: 'recon-bolt' }
  url.setState({ map: 'bind', side: 'attacker', use: 'used', ...picked }, true)
  render(<UsageBlock team="c9" map="bind" />)
  expect(screen.getByRole('heading', { name: /on Bind\?/ })).toBeTruthy()
  const kind = screen.getByRole('link', { name: /Smokes/ })
  expect(kind.getAttribute('href')).toBe(
    '/teams/c9/utility?map=bind&side=attacker&use=used&kind=smoke',
  )
  fireEvent.click(screen.getByRole('link', { name: /neT/ }))
  fireEvent.click(kind, { ctrlKey: true })
  vi.runAllTimers()
  expect(up).not.toHaveBeenCalled()
  fireEvent.click(kind)
  expect(up).not.toHaveBeenCalled()
  vi.runAllTimers()
  expect(up).toHaveBeenCalledWith(0, 0)
})

it('shows nothing when one of the two teams has no round detail', () => {
  page.answers.g2 = { players: [], utility: null }
  const { container } = render(<UsageBlock team="c9" opponent="g2" />)
  expect(container.innerHTML).toBe('')
})
