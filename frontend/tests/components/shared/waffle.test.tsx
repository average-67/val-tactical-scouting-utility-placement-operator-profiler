import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Waffle } from '@/components/shared/waffle'

afterEach(cleanup)
const filled = (c: HTMLElement, cls: string) => c.querySelectorAll(`.${cls}`).length

it('12 of 20 fills 12 of 20 squares', () => {
  const { container } = render(<Waffle share={{ count: 12, total: 20 }} label="Won" />)
  expect(filled(container, 'bg-primary')).toBe(12)
  expect(filled(container, 'bg-track')).toBe(8)
  expect(screen.getByText(/12 of 20 rounds/)).toBeTruthy()
})

it('5 of 7 is grey with no percent', () => {
  const { container } = render(<Waffle share={{ count: 5, total: 7 }} label="Won" />)
  expect(filled(container, 'bg-primary')).toBe(0)
  expect(filled(container, 'bg-muted-foreground')).toBe(5)
  expect(container.textContent).not.toContain('%')
})

it('300 of 1000 caps at 100 squares, 30 filled, true n in caption', () => {
  const { container } = render(<Waffle share={{ count: 300, total: 1000 }} label="Won" />)
  expect(filled(container, 'bg-primary')).toBe(30)
  expect(container.querySelectorAll('[aria-hidden]').length).toBe(100)
  expect(screen.getByText(/300 of 1000 rounds/)).toBeTruthy()
})

it('0 total says none in this window', () => {
  const { container } = render(<Waffle share={{ count: 0, total: 0 }} label="Won" />)
  expect(container.textContent).toContain('none in this window')
  expect(container.querySelectorAll('span').length).toBe(0)
})
