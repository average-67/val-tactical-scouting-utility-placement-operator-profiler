import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { BarList } from '@/components/shared/bars'

afterEach(cleanup)

it('accepts rate as an alias of share', () => {
  const { container } = render(
    <BarList items={[{ key: 'a', label: 'A', rate: { count: 3, total: 10 } }]} />,
  )
  expect(container.textContent).toContain('3 of 10')
})

it('puts the tip on the button, so the keyboard reaches it', () => {
  const items = [{ key: 'a', label: 'A', share: { count: 3, total: 10 }, tip: 'more' }]
  const { container } = render(<BarList items={items} onPick={() => {}} />)
  expect(container.querySelector('button')?.dataset.tip).toBeTruthy()
  expect(container.querySelector('li')?.dataset.tip).toBeUndefined()
})
