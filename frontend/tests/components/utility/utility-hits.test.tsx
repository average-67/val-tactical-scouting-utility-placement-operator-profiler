import { render, screen } from '@testing-library/react'
import { afterAll, expect, it, vi } from 'vitest'
import type { UtilityLayer } from '@/api/generated'
import type { UtilityView } from '@/components/utility/utility-data'

vi.mock('@/hooks/data/utility-view', () => ({ kindLabel: (k: string) => k }))
vi.mock('@/components/map/heat/heat-map', () => ({ HeatMap: () => null }))
vi.mock('@/components/map/map-view', () => ({ MapView: () => null }))
vi.mock('@/components/utility/utility-tiles', () => ({
  AbilityPicker: () => null,
  KindSelect: () => null,
  useAbilities: () => ({ rows: [] }),
}))

import { Show, TimeBand, UtilityMapBlock } from '@/components/utility/utility-map'

const hit = (cell: number) => ({
  cell,
  side: 'defender',
  ability: 'nanoswarm',
  rounds: { count: 10, total: 10 },
})

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
)
afterAll(() => vi.unstubAllGlobals())

it('counts hits, not rounds, when one round hits in two squares', () => {
  const none = () => undefined
  const { container } = render(
    <UtilityMapBlock
      v={{ allowed: new Set(['nanoswarm']) } as unknown as UtilityView}
      map="lotus"
      spots={[]}
      layer={{ hits: [hit(0), hit(1)] } as unknown as UtilityLayer}
      metre={0.008}
      abilities={[]}
      grid={20}
      onHover={none}
      onPin={none}
      show={Show.hits}
      onShow={none}
      band={TimeBand.any}
      onBand={none}
    />,
  )
  const list = screen.getByRole('list').textContent
  expect(list).toContain('20/20 hits')
  expect(list).not.toContain('rounds')
  expect(container.textContent).toContain('once a round in each square')
})
