import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GamesPopover } from '@/components/shared/games-popover'

afterEach(cleanup)

vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({ name: () => 'LYON', options: [] }),
}))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useTeams: () => ({}),
  useChampions: () => ({}),
}))

const game = (id: string, date: string, won: boolean) => ({
  id,
  date,
  opponent: 'lyon',
  won,
  label: `${id} label`,
  picks: ['Ahri'],
})
const items = [
  game('c', '2026-03-05', true),
  game('b', '2026-03-05', false),
  game('a', '2026-03-01', true),
]

describe('GamesPopover', () => {
  it('opens on keyboard focus, shows the games, closes on Escape', () => {
    render(
      <GamesPopover items={items} title="Games behind 1 of 2">
        1 of 2 maps
      </GamesPopover>,
    )
    const b = screen.getByRole('button', { name: '1 of 2 maps' })
    vi.spyOn(b, 'matches').mockReturnValue(true)
    fireEvent.focus(b)
    expect(screen.getByRole('dialog', { name: 'Games behind 1 of 2' })).toBeTruthy()
    expect(screen.getByRole('img', { name: items[0].label })).toBeTruthy()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('runs load once, on first open', async () => {
    const load = vi.fn().mockResolvedValue(items)
    render(<GamesPopover load={load}>3 of 9</GamesPopover>)
    expect(load).not.toHaveBeenCalled()
    const b = screen.getByRole('button')
    await act(async () => void fireEvent.click(b))
    await act(async () => void fireEvent.click(b))
    await act(async () => void fireEvent.click(b))
    expect(load).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('img', { name: items[0].label })).toBeTruthy()
  })

  it('shows the empty and failed states', async () => {
    render(<GamesPopover items={[]}>0</GamesPopover>)
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByText('none in this window')).toBeTruthy()
    cleanup()
    render(<GamesPopover load={() => Promise.reject(new Error('x'))}>1</GamesPopover>)
    await act(async () => void fireEvent.click(screen.getByRole('button')))
    expect(screen.getByText('Could not load the list')).toBeTruthy()
  })

  it('asks again when reopened after a failure', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(items)
    render(<GamesPopover load={load}>1</GamesPopover>)
    const b = screen.getByRole('button')
    for (let i = 0; i < 2; i++) await act(async () => void fireEvent.click(b)) // open, close
    await act(async () => void fireEvent.click(b))
    expect(load).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('img', { name: items[0].label })).toBeTruthy()
  })

  it('draws one row per series and counts the wins', () => {
    render(<GamesPopover items={items}>3</GamesPopover>)
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getAllByText('LYON')).toHaveLength(2)
    expect(screen.getByText(/2 of 3/)).toBeTruthy()
  })
})
