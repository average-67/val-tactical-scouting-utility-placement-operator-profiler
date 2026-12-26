import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { SheetColours, SheetThemePicker } from '@/components/report/sheet-theme'
import { APP } from '@/lib/game/app'

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

it('colours the sheet and its printed page by the picked paper, and remembers it', () => {
  const { container } = render(
    <>
      <SheetThemePicker />
      <SheetColours>x</SheetColours>
    </>,
  )
  const sheet = container.querySelector<HTMLElement>('[data-sheet]')!
  expect(sheet.dataset.sheet).toBe('light')
  expect(sheet.querySelector('style')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Dark' }))
  expect(sheet.dataset.sheet).toBe('dark')
  expect(sheet.querySelector('style')?.textContent).toContain(APP.darkPage.paper)
  expect(localStorage.getItem('report-sheet-theme')).toBe('"dark"')
})
