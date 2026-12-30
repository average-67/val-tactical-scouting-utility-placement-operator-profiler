import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Legend, Mark } from '@/components/shared/legend'
import { cardOf } from '@/lib/app/tips'

it('puts the own mark of an entry beside its hint', () => {
  const { container } = render(
    <Legend items={[{ name: 'Won', look: 'bg-chart-1', mark: Mark.dot, tip: 'Rounds won' }]} />,
  )
  const card = cardOf(container.querySelector('[data-tip]')!)!
  expect(card.title).toBe('Rounds won')
  expect(render(<>{card.picture}</>).container.innerHTML).toContain('rounded-full bg-chart-1')
})
