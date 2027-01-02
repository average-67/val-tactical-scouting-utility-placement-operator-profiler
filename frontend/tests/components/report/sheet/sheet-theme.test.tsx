import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { SheetColours, SheetThemePicker } from '@/components/report/sheet/sheet-theme'
import { APP } from '@/lib/game/app'
import { useSheetTheme } from '@/lib/report/sheet-theme'

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

it('looks like the app until a paper is picked, prints on light paper, and remembers the pick', () => {
  const { container } = render(
    <>
      <SheetThemePicker />
      <SheetColours>x</SheetColours>
    </>,
  )
  const sheet = container.querySelector<HTMLElement>('[data-sheet]')!
  expect(sheet.dataset.sheet).toBe('dark')
  act(() => void dispatchEvent(new Event('beforeprint')))
  expect(sheet.dataset.sheet).toBe('light')
  expect(sheet.querySelector('style')).toBeNull()
  act(() => void dispatchEvent(new Event('afterprint')))
  fireEvent.click(screen.getByRole('button', { name: 'Light' }))
  expect(sheet.dataset.sheet).toBe('light')
  fireEvent.click(screen.getByRole('button', { name: 'Dark' }))
  expect(sheet.dataset.sheet).toBe('dark')
  expect(sheet.querySelector('style')?.textContent).toContain(APP.darkPage.paper)
  expect(localStorage.getItem('report-sheet-theme')).toBe('"dark"')
})

it('is on light paper the moment the print button asks for the page', () => {
  useSheetTheme.setState({ picked: undefined })
  let asked: string | undefined
  const { container } = render(
    <>
      <button
        type="button"
        onClick={() => {
          dispatchEvent(new Event('beforeprint'))
          asked = container.querySelector<HTMLElement>('[data-sheet]')!.dataset.sheet
          dispatchEvent(new Event('afterprint'))
        }}
      >
        Print
      </button>
      <SheetColours>x</SheetColours>
    </>,
  )
  screen.getByRole('button', { name: 'Print' }).click()
  expect(asked).toBe('light')
})
