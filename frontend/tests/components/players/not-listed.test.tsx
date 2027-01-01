import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Player } from '@/api/generated'
import { NotListed } from '@/components/players/players-sections'

vi.mock('@/hooks/data/use-teams', () => ({ useTeamList: () => ({ name: () => 'Cloud9' }) }))

afterEach(cleanup)

const lineup = [{ name: 'OXY' }, { name: 'v1c' }] as Player[]
const anyAgent = vi.fn()
const show = (listed: Player[], agents: string[], asked?: string) =>
  render(
    <NotListed
      team="cloud9"
      lineup={lineup}
      listed={listed}
      agents={agents}
      asked={asked}
      onAnyAgent={anyAgent}
    />,
  )
const says = () => screen.queryByRole('heading')?.textContent

it('says nothing when the asked player and agent are on the page', () => {
  show(lineup, [])
  show(lineup.slice(0, 1), ['jett'], 'OXY')
  expect(says()).toBeUndefined()
})

it('says that a player is not in the lineup, whatever the agent', () => {
  show([], ['jett'], 'nataNk')
  expect(says()).toBe('nataNk is not in this lineup')
})

it('says who did not play the agent and offers to drop it', () => {
  show(lineup.slice(0, 1), ['jett'], 'v1c')
  expect(says()).toBe('v1c did not play Jett')
  cleanup()
  show([], ['chamber', 'iso'])
  expect(says()).toBe('Nobody here played Chamber or Iso')
  fireEvent.click(screen.getByRole('button', { name: 'Remove Agent: Chamber, Iso' }))
  expect(anyAgent).toHaveBeenCalledOnce()
})
