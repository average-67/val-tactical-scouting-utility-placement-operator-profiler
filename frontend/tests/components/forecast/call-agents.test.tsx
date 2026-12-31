import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import type { HistorySeries, ReplayOut } from '@/api/generated'
import { AgentCalls, CallAgents } from '@/components/forecast/call-agents'

type LinkProps = { to: string; children: ReactNode }

vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: LinkProps) => <a href={to}>{children}</a>,
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({
    match: () => ({ to: '/match' }),
    map: () => ({ to: '/map' }),
    player: () => ({ to: '/player' }),
  }),
}))
vi.mock('@/hooks/data/use-lineup', async () => (await import('../../helpers/lineup-mock')).everyone)
vi.mock('@/hooks/data/use-teams', () => ({ useTeamList: () => ({}), useTeamOption: () => ({}) }))
vi.mock('@/hooks/data/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))

const replay = {
  key: 'k',
  steps: [],
  maps: [
    {
      game_number: 1,
      map: 'haven',
      last: { days: 90, won: false, recent: false },
      agents: [
        { player: 'Ace', played: 'jett', shown: ['raze', 'jett'], hit: false },
        { player: 'Bee', played: 'miks', shown: ['miks'], hit: true },
        { player: 'Cid', played: 'sage', shown: [], hit: false },
      ],
    },
  ],
} as unknown as ReplayOut

it('hides each agent until it is called, then shows the whole five', () => {
  render(
    <CallAgents replay={replay} series={{ key: 'k' } as HistorySeries} matches={[]} team="t" />,
  )
  expect(screen.getByRole('heading', { name: 'Who does Ace play on Haven?' })).toBeTruthy()
  const five = () => within(screen.getByRole('list', { name: 'Their five' }))
  expect(five().queryByAltText('jett')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Jett' }))
  fireEvent.click(screen.getByRole('button', { name: 'Call Jett' }))
  expect(screen.getByText('Ace played')).toBeTruthy()
  expect(
    screen.getByText('It was our 2nd name. Their last time here: 90 days before, lost.'),
  ).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Next step' }))
  expect(screen.getByRole('button', { name: 'Jett' }).hasAttribute('disabled')).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Miks' }))
  fireEvent.click(screen.getByRole('button', { name: 'Call Miks' }))
  fireEvent.click(screen.getByRole('button', { name: 'See the whole series' }))
  expect(screen.getByText(/had 1\/2 agents right/)).toBeTruthy()
  expect(screen.getByAltText('raze')).toBeTruthy()
  expect(screen.getByText('No call')).toBeTruthy()
})

it('gives no score for a map we made no call on', () => {
  const agents = [{ player: 'Cid', played: 'sage', shown: [], hit: false }]
  render(<AgentCalls maps={[{ game_number: 1, map: 'haven', agents }] as never} />)
  expect(screen.getByText('No call')).toBeTruthy()
  expect(screen.queryByText(/agents right/)).toBeNull()
})
