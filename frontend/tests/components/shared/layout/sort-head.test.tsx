import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { SortHead, useSort } from '@/components/shared/layout/sort-head'

const ROWS = [
  { name: 'a', won: 2, lost: 9 },
  { name: 'b', won: undefined, lost: 1 },
  { name: 'c', won: 7, lost: 5 },
]

function Sample() {
  const { rows, sort } = useSort('sample', ROWS, (r, by) => r[by as 'won' | 'lost'], 'won')
  return (
    <table>
      <thead>
        <tr>
          <SortHead sort={sort} column="won">
            Won
          </SortHead>
          <SortHead sort={sort} column="lost">
            Lost
          </SortHead>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td data-testid="order">{rows.map((r) => r.name).join('')}</td>
        </tr>
      </tbody>
    </table>
  )
}

it('sorts from most to least, turns on a second press, and keeps empty rows last', () => {
  render(<Sample />)
  const order = () => screen.getByTestId('order').textContent
  const press = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }))
  expect(order()).toBe('cab')
  press(/^Won/)
  expect(order()).toBe('acb')
  press(/^Lost/)
  expect(order()).toBe('acb')
  press(/^Lost/)
  expect(order()).toBe('bca')
})
