import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MapArrows, type ArrowMark } from '@/components/map/map-arrows'

const mark = (over: Partial<ArrowMark> = {}): ArrowMark => ({
  id: 'a',
  from: { u: 0.1, v: 0.1 },
  to: { u: 0.6, v: 0.4 },
  count: 3,
  total: 6,
  title: '3/6 kills',
  ...over,
})

describe('MapArrows', () => {
  it('draws a head and the label', () => {
    const { container } = render(<MapArrows marks={[mark({ label: '3/6 kills' })]} />)
    expect(container.querySelector('polygon')).not.toBeNull()
    expect(container.querySelector('text')?.textContent).toBe('3/6 kills')
  })
  it('draws a wall without a head', () => {
    const { container } = render(<MapArrows marks={[mark({ wall: true })]} />)
    expect(container.querySelector('polygon')).toBeNull()
    expect(container.querySelector('line')?.getAttribute('stroke-dasharray')).toBeTruthy()
  })
  it('opens on a click and on Enter', () => {
    const pick = vi.fn()
    render(<MapArrows marks={[mark({ onPick: pick })]} />)
    const b = screen.getByRole('button', { name: '3/6 kills' })
    fireEvent.click(b)
    fireEvent.keyDown(b, { key: 'Enter' })
    expect(pick).toHaveBeenCalledTimes(2)
  })
  it('draws a dot that can be picked', () => {
    const pick = vi.fn()
    render(
      <MapArrows
        marks={[]}
        dots={[
          { id: 'd', at: { u: 0.5, v: 0.5 }, count: 4, total: 9, title: 'Spot 4/9', onPick: pick },
        ]}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Spot 4/9' }))
    expect(pick).toHaveBeenCalledWith('d')
  })
  it('draws nothing for an arrow with no length', () => {
    const { container } = render(<MapArrows marks={[mark({ to: { u: 0.1, v: 0.1 } })]} />)
    expect(container.querySelector('line')).toBeNull()
  })
})
