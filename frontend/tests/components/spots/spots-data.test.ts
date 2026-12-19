import { describe, expect, it, vi } from 'vitest'
import { Evidence, Side } from '@/api/generated'
import type { Rate, Spot } from '@/api/generated'
import { MapSide } from '@/components/map/use-map-view'
import { activeRemovals, kpiSpots, spotKeep, spotList } from '@/components/spots/spots-data'

const rate = (x: number, n: number): Rate =>
  ({ x, n, unit: 'rounds', hidden: false, low: null, high: null, thin: false }) as Rate
const spot = (cell: number, side: Spot['side'], x: number, evidence: Spot['evidence']) =>
  ({
    cell,
    side,
    agent: 'sova',
    ability: 'recon',
    rounds: rate(x, 10),
    players: ['a'],
    evidence,
  }) as unknown as Spot

const base = { side: MapSide.both, agent: [], player: [], theirs: false }

describe('spots data', () => {
  const a = spot(1, Side.attacker, 3, Evidence.history)
  const b = spot(2, Side.defender, 6, Evidence.repeats)
  it('keeps by side and by their habits only', () => {
    expect([a, b].filter(spotKeep({ ...base, side: Side.defender }))).toEqual([b])
    expect([a, b].filter(spotKeep({ ...base, theirs: true }))).toEqual([b])
  })
  it('lists habits first, then the biggest share', () => {
    expect(spotList([a, b], () => true)).toEqual([b, a])
  })
  it('shows habits as the headline spots when there are any', () => {
    expect(kpiSpots([a, b], [b])).toEqual([b])
    expect(kpiSpots([a, b], [])).toEqual([b, a])
  })
  it('offers a removal per active filter', () => {
    const clear = vi.fn()
    const setTheirs = vi.fn()
    const removals = activeRemovals({
      filters: { ...base, agent: ['sova'], theirs: true },
      pin: 'x',
      clear,
      setTheirs,
      setPin: vi.fn(),
    })
    expect(removals.map((r) => r.label)).toEqual([
      'Remove Agent: Sova',
      'Show all spots',
      'Remove pin',
    ])
    removals[0].run()
    expect(clear).toHaveBeenCalledWith('agent')
  })
})
