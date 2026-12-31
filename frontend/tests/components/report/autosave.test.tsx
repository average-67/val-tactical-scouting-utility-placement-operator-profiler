import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Editable } from '@/components/report/editor/own-blocks'

it('saves typed text after a pause, when the tab is hidden and when the field goes away', () => {
  vi.useFakeTimers()
  const onCommit = vi.fn()
  const { unmount } = render(<Editable value="" label="Note" onCommit={onCommit} />)
  const el = screen.getByRole('textbox', { name: 'Note' })
  const type = (text: string) => {
    el.textContent = text
    fireEvent.input(el)
  }
  type('ward river')
  act(() => vi.advanceTimersByTime(600))
  expect(onCommit).toHaveBeenLastCalledWith('ward river')
  type('ban Olaf')
  fireEvent(document, new Event('visibilitychange'))
  expect(onCommit).toHaveBeenLastCalledWith('ban Olaf')
  type('pick Ezreal')
  unmount()
  expect(onCommit).toHaveBeenLastCalledWith('pick Ezreal')
  vi.useRealTimers()
})

it('does not mark a name that ends with a space in the data as edited', () => {
  const onCommit = vi.fn()
  const { unmount } = render(<Editable value="Loki " label="Name" onCommit={onCommit} />)
  fireEvent(document, new Event('visibilitychange'))
  unmount()
  expect(onCommit).not.toHaveBeenCalled()
})
