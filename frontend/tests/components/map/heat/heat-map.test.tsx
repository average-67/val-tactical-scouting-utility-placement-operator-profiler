import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { HeatMap } from '@/components/map/heat/heat-map'

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})
afterEach(() => (cleanup(), vi.unstubAllGlobals()))

const textOf = (counts: number[]) =>
  render(
    <HeatMap
      map="haven"
      unit="plants"
      onHover={() => {}}
      cells={counts.map((count, i) => ({
        u: 0.2 + i / 5,
        v: 0.5,
        count,
        place: ['A Site', 'B Site'][i],
      }))}
    />,
  ).container.textContent

it('writes a percent on the map, also under 8 cases', () => {
  expect(textOf([6, 2])).toContain('75%')
  cleanup()
  expect(textOf([5, 2])).toContain('71%')
})

it('names one case in the singular', () => {
  expect(textOf([1, 1])).toContain('more: up to 1 plant in one spot')
})
