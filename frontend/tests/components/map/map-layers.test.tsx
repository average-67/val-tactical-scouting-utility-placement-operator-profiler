import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MapLayers } from '@/components/map/map-layers'
import fx from '../../fixtures/map-layers.json'

vi.mock('@/components/map/heat-layer', () => ({ HeatLayer: () => null }))
afterEach(cleanup)

describe('MapLayers', () => {
  it('lists top cells as text with x of n', () => {
    render(<MapLayers map={fx.map} cells={fx.cells} total={fx.total} />)
    expect(screen.getByRole('list', { name: /top cells/i }).textContent).toContain(
      '12 of 20 rounds',
    )
  })
  it('draws spots, names and captions', () => {
    render(
      <MapLayers
        map="ascent"
        spots={fx.spots}
        names={fx.names}
        arrows={fx.arrows}
        shapes={fx.shapes as never}
      />,
    )
    expect(screen.getByText('3 of 5 rounds')).toBeTruthy()
    expect(screen.getByText('A Main')).toBeTruthy()
    expect(screen.getByText(/direction only/)).toBeTruthy()
    expect(screen.getByText(/Standard size/)).toBeTruthy()
  })
  it('scrubber swaps the window cells', () => {
    render(<MapLayers map="ascent" windows={fx.windows} />)
    expect(screen.getByRole('list').textContent).toContain('12 of 20')
    fireEvent.click(screen.getByRole('button', { name: '20-40 s' }))
    expect(screen.getByRole('list').textContent).toContain('7 of 18')
  })
  it('difference shows them and us', () => {
    render(<MapLayers map="ascent" difference={fx.difference} />)
    expect(screen.getByRole('list').textContent).toContain(
      'Them 12 of 20 rounds; us 0 of 20 rounds',
    )
  })
})
