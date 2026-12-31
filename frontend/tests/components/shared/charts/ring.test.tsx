import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Ring } from '@/components/shared/charts/ring'

afterEach(cleanup)

const share = { count: 30, total: 40 }

it('says the league beside the share, and answers a press', () => {
  const onPick = vi.fn()
  render(
    <Ring
      label="Defence"
      share={share}
      league={{ count: 50, total: 100 }}
      unit="games"
      onPick={onPick}
      on
    />,
  )
  const ring = screen.getByRole('button', { pressed: true })
  expect(ring.textContent).toBe('Defence75%30/40league 50%')
  fireEvent.click(ring)
  expect(onPick).toHaveBeenCalledOnce()
})

it('leaves out a league of too few', () => {
  const { container } = render(
    <Ring label="Won" share={share} league={{ count: 1, total: 2 }} unit="games" />,
  )
  expect(container.textContent).toBe('Won75%30/40')
})
