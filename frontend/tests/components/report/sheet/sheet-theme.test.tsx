import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { SheetColours, SheetThemePicker } from '@/components/report/sheet/sheet-theme'
import { APP } from '@/lib/game/app'
import { ACCENTS } from '@/lib/report/sheet-theme'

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

it('gives the sheet the picked colour, and takes it back', () => {
  const { container } = render(
    <>
      <SheetThemePicker />
      <SheetColours>x</SheetColours>
    </>,
  )
  const sheet = container.querySelector<HTMLElement>('[data-sheet]')!
  expect(sheet.dataset.accent).toBeUndefined()
  fireEvent.click(screen.getByRole('button', { name: 'Violet' }))
  expect(sheet.dataset.accent).toBe('violet')
  expect(localStorage.getItem('report-sheet-accent')).toBe('"violet"')
  fireEvent.click(screen.getByRole('button', { name: "The app's colour" }))
  expect(sheet.dataset.accent).toBeUndefined()
})

const light = (hex: string) =>
  [1, 3, 5]
    .map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

it.each(ACCENTS.filter((a) => 'light' in a))('$label reads on both papers', (a) => {
  expect(contrast(a.light, '#ffffff')).toBeGreaterThan(4.5)
  expect(contrast(a.dark, APP.darkPage.paper)).toBeGreaterThan(4.5)
})
