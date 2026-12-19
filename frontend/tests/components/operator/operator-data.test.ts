import { describe, expect, it } from 'vitest'
import type { OperatorOut, Rate } from '@/api/generated'
import { mapsByHold, operatorKpis } from '@/components/operator/operator-data'

const rate = (x: number, n = 10, hidden = false): Rate =>
  ({ x, n, unit: 'rounds', hidden, low: null, high: null, thin: false }) as Rate

describe('operator data', () => {
  it('orders maps by rounds held', () => {
    const o = {
      by_map: [
        { map: 'ascent', hold: rate(2) },
        { map: 'bind', hold: rate(9) },
      ],
    } as unknown as OperatorOut
    expect(mapsByHold(o).map((m) => m.map)).toEqual(['bind', 'ascent'])
  })
  it('leaves out a figure the answer does not have and notes a known pickup spot', () => {
    const o = {
      won_with: rate(5),
      won_without: rate(4),
      opening_duels: rate(3),
      league_opening_duels: rate(3),
      changes_hands: null,
      pickups: rate(2),
      pickups_precise: rate(1),
    } as unknown as OperatorOut
    const kpis = operatorKpis(o, 'Operator')
    expect(kpis.map((k) => k.label)).not.toContain('Maps where it changed hands')
    expect(kpis.at(-1)?.note).toBe('1/10 rounds with a known pickup spot')
  })
})
