import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GamesPopover } from '@/components/shared/games-popover'

afterEach(cleanup)

const items = [{ id: 'secret-id', label: '01/02/2025, vs C9, Ascent 13-7, won' }]

describe('GamesPopover', () => {
  it('opens on keyboard focus, shows labels not ids, closes on Escape', () => {
    render(
      <GamesPopover items={items} title="Games behind 1 of 2">
        1 of 2 maps
      </GamesPopover>,
    )
    const b = screen.getByRole('button', { name: '1 of 2 maps' })
    vi.spyOn(b, 'matches').mockReturnValue(true)
    fireEvent.focus(b)
    expect(screen.getByRole('dialog', { name: 'Games behind 1 of 2' })).toBeTruthy()
    expect(screen.getByText(items[0].label)).toBeTruthy()
    expect(screen.queryByText(/secret-id/)).toBeNull()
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
    expect(screen.getByText(items[0].label)).toBeTruthy()
  })

  it('shows the empty and failed states and the overflow count', async () => {
    render(<GamesPopover items={[]}>0</GamesPopover>)
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByText('none in this window')).toBeTruthy()
    cleanup()
    render(<GamesPopover load={() => Promise.reject(new Error('x'))}>1</GamesPopover>)
    await act(async () => void fireEvent.click(screen.getByRole('button')))
    expect(screen.getByText('Could not load the list')).toBeTruthy()
    cleanup()
    const many = Array.from({ length: 5 }, (_, i) => ({ id: `${i}`, label: `g${i}` }))
    render(
      <GamesPopover items={many} max={2}>
        5
      </GamesPopover>,
    )
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByText('and 3 more')).toBeTruthy()
  })

  it('asks again when reopened after a failure', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(items)
    render(<GamesPopover load={load}>1</GamesPopover>)
    const b = screen.getByRole('button')
    for (let i = 0; i < 2; i++) await act(async () => void fireEvent.click(b)) // open, close
    await act(async () => void fireEvent.click(b))
    expect(load).toHaveBeenCalledTimes(2)
    expect(screen.getByText(items[0].label)).toBeTruthy()
  })
})
