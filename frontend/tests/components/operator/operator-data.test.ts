import { describe, expect, it } from 'vitest'
import type { OperatorOut, OperatorTimingOut, Share } from '@/api/generated'
import {
  forwardMarks,
  holderOrder,
  TIER_WEAPON,
  mapsByHold,
  operatorKpis,
  topTicked,
  windowLayers,
} from '@/components/operator/operator-data'

const rate = (count: number, total = 10): Share => ({ count, total })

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
  it('leaves out a figure the answer does not have', () => {
    const o = {
      won_with: rate(5),
      won_without: rate(4),
      opening_duels: rate(3),
      league_opening_duels: rate(3),
      changes_hands: null,
      pickups: rate(2),
    } as unknown as OperatorOut
    const kpis = operatorKpis(o, 'Operator')
    expect(kpis.map((k) => k.label)).not.toContain('Maps where it changed hands')
    expect(kpis.at(-1)?.label).toBe('Rounds with a mid-round pickup')
  })
})

describe('agent select rule', () => {
  const ranks = [
    { agent: 'jett', rounds: 90, maps: 10 },
    { agent: 'sova', rounds: 20, maps: 10 },
  ]
  it('takes the highest listed of the ticked agents', () => {
    expect(topTicked(ranks, ['sova', 'jett'])?.agent).toBe('jett')
    expect(topTicked(ranks, ['sova'])?.agent).toBe('sova')
    expect(topTicked(ranks, [])).toBeUndefined()
  })
  it('turns timing cells into minimap cells', () => {
    const t = {
      layer: { grid: 20 },
      windows: [
        {
          start_s: 0,
          end_s: 20,
          no_operator_alive: rate(1, 12),
          cells: [{ cell: 21, callout: 'A Main', rounds: rate(5, 12) }],
        },
      ],
    } as unknown as OperatorTimingOut
    const [w] = windowLayers(t)
    expect(w.label).toBe('0–20 s')
    expect(w.cells[0]).toMatchObject({ weight: 5, rate: { count: 5, total: 12 } })
  })
})

describe('operator visuals data', () => {
  it('marks each window at its middle and names the stance only with 8+ rounds', () => {
    const t = {
      windows: [
        { start_s: 0, end_s: 20, rate: rate(6, 10), stance: 'forward' },
        { start_s: 20, end_s: 40, rate: rate(2, 5), stance: 'held_back' },
      ],
    } as unknown as OperatorTimingOut
    const m = forwardMarks(t, 'forward')
    expect(m.map((x) => x.seconds)).toEqual([10, 30])
    expect(m[0].label).toBe('0–20 s, forward')
    expect(m[1].label).toBe('20–40 s')
    expect(m[0].sample).toEqual(rate(6, 10))
  })
  it('orders ticked agents by the league list', () => {
    const ranks = [{ agent: 'jett' }, { agent: 'sova' }, { agent: 'omen' }] as never
    expect(holderOrder(ranks, ['omen', 'jett'])).toEqual(['jett', 'omen'])
  })
  it('has a weapon file for every tier', () => {
    expect(Object.keys(TIER_WEAPON)).toHaveLength(6)
  })
})
