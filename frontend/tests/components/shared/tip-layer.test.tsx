import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { TipLayer } from '@/components/shared/tip-layer'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const hover = (el: Element) => {
  fireEvent(el, new MouseEvent('pointerover', { bubbles: true }))
  act(() => void vi.advanceTimersByTime(400))
}

it('shows the text of the row under the pointer, and hides it on leaving, Escape and scroll', () => {
  render(
    <>
      <TipLayer />
      <p>outside</p>
      <ul>
        <li data-tip={'Eclipse\n12 of 52 games'}>
          <span>icon</span>
        </li>
      </ul>
    </>,
  )
  hover(screen.getByText('icon'))
  expect(screen.getByRole('tooltip').textContent).toBe('Eclipse\n12 of 52 games')
  hover(screen.getByText('outside'))
  expect(screen.queryByRole('tooltip')).toBeNull()
  for (const leave of [
    () => fireEvent.keyDown(document, { key: 'Escape' }),
    () => fireEvent.scroll(document),
  ]) {
    hover(screen.getByText('icon'))
    expect(screen.queryByRole('tooltip')).not.toBeNull()
    act(() => void leave())
    expect(screen.queryByRole('tooltip')).toBeNull()
  }
})

it('leaves the pointer to a button in the row that opens a list of its own', () => {
  render(
    <>
      <TipLayer />
      <div data-tip="the row">
        <button data-state="closed">12 of 52</button>
      </div>
    </>,
  )
  hover(screen.getByRole('button'))
  expect(screen.queryByRole('tooltip')).toBeNull()
})
