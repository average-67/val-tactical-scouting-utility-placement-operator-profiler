import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { ActiveTip } from '@/components/map/map-overlay'
import { Side } from '@/api/generated'
import { ChartKind } from '@/lib/stats/tip'

afterEach(cleanup)

const point = { id: '1', u: 0.5, v: 0.5, weight: 5, label: 'A Site' }

const textOf = (more: object, pinnable = false) =>
  render(
    <ActiveTip
      point={{ ...point, ...more }}
      unit="rounds"
      pinnable={pinnable}
      pinned={false}
      onClose={() => {}}
    />,
  ).container.textContent

it('says a share with its sample, the side and that a few cases are few', () => {
  const said = textOf({ rate: { count: 3, total: 5 }, side: Side.defender }, true)
  for (const part of [
    'A Site',
    'Defence',
    '60%',
    '3/5 rounds',
    'Fewer than 8 rounds',
    'Press to pin',
  ])
    expect(said).toContain(part)
})

it('counts a mark without a share', () => {
  expect(textOf({ weight: 1 })).toBe('A Site1round')
})

it('draws the bars of a point in place of a number', () => {
  const chart = {
    kind: ChartKind.bars,
    bars: [{ name: 'Sentinels', part: 50, value: '50%', note: '5/10' }],
  }
  const said = textOf({ chart })
  expect(said).toBe('A SiteSentinels50%5/10')
})
