/// <reference types="node" />
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { OperatorOut, OperatorTimingOut, Share } from '@/api/generated'
import {
  holderLine,
  holderOrder,
  TIER_WEAPON,
  mapsByHold,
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
  it('orders ticked agents by the league list', () => {
    const ranks = [{ agent: 'jett' }, { agent: 'sova' }, { agent: 'omen' }] as never
    expect(holderOrder(ranks, ['omen', 'jett'])).toEqual(['jett', 'omen'])
  })
  it('has a weapon file for every tier', () => {
    const missing = Object.values(TIER_WEAPON).filter(
      (w) => !existsSync(`public/val/weapon/${w}.webp`),
    )
    expect(missing).toEqual([])
  })
})

describe('holderLine', () => {
  const held = (count: number) => ({ attacker: rate(0), defender: rate(count) })
  const o = (count: number) => ({ main_holder: null, hold: held(count) }) as OperatorOut
  it('never says nobody when rounds were held without a named holder', () => {
    expect(holderLine(o(9), 'Operator', { agent: 'jett' })?.lead).toBe(
      'Jett has held the Operator.',
    )
    expect(holderLine(o(9), 'Operator')?.lead).toBe('They have held the Operator.')
    expect(holderLine(o(0), 'Operator')).toBeUndefined()
  })
})
