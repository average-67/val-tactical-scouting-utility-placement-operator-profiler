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
        <li data-tip={'Eclipse\n12/52 games'}>
          <span>icon</span>
        </li>
      </ul>
    </>,
  )
  hover(screen.getByText('icon'))
  expect(screen.getByRole('tooltip').textContent).toBe('Eclipse\n12/52 games')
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

it('shows the text of the row when a button in it gets the keyboard, and names it for a reader', () => {
  render(
    <>
      <TipLayer />
      <div data-tip="Eclipse">
        <button type="button">Pick</button>
      </div>
    </>,
  )
  const button = screen.getByRole('button')
  vi.spyOn(button, 'matches').mockImplementation((asked) => asked === ':focus-visible')
  fireEvent.focusIn(button)
  act(() => void vi.advanceTimersByTime(1))
  expect(screen.getByRole('tooltip').textContent).toBe('Eclipse')
  expect(button.getAttribute('aria-describedby')).toBe(screen.getByRole('tooltip').id)
  fireEvent.scroll(document)
  expect(screen.getByRole('tooltip').textContent).toBe('Eclipse')
  fireEvent.focusOut(button)
  expect(screen.queryByRole('tooltip')).toBeNull()
  expect(button.hasAttribute('aria-describedby')).toBe(false)
})

it('leaves the pointer to a button in the row that opens a list of its own', () => {
  render(
    <>
      <TipLayer />
      <div data-tip="the row">
        <button data-state="closed">12/52</button>
      </div>
    </>,
  )
  hover(screen.getByRole('button'))
  expect(screen.queryByRole('tooltip')).toBeNull()
})

it('stays open after a tap, also when the row tapped before loses the focus', () => {
  render(
    <>
      <TipLayer />
      <p data-tip="Row one">one</p>
      <p data-tip="Row two">two</p>
    </>,
  )
  const pointerLeavesPage = (pointerType: string) =>
    fireEvent(document.documentElement, Object.assign(new Event('pointerleave'), { pointerType }))
  hover(screen.getByText('two'))
  pointerLeavesPage('touch')
  fireEvent.focusOut(screen.getByText('one'))
  expect(screen.getByRole('tooltip').textContent).toBe('Row two')
  pointerLeavesPage('mouse')
  expect(screen.queryByRole('tooltip')).toBeNull()
  hover(screen.getByText('two'))
  fireEvent.focusOut(screen.getByText('two'))
  expect(screen.queryByRole('tooltip')).toBeNull()
})
