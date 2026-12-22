import { describe, expect, it } from 'vitest'
import { Side } from '@/api/generated'
import type { Share, Spot } from '@/api/generated'
import { MapSide } from '@/components/map/use-map-view'
import { numberSpots, spotId, spotKeep } from '@/components/spots/spots-data'

const rate = (count: number, total: number): Share => ({ count, total })
const spot = (cell: number, side: Spot['side'], x: number) =>
  ({
    cell,
    side,
    agent: 'sova',
    ability: 'recon',
    rounds: rate(x, 10),
    players: ['a'],
  }) as unknown as Spot

const base = { side: MapSide.both, agent: [], player: [] }

describe('spots data', () => {
  const a = spot(1, Side.attacker, 3)
  const b = spot(2, Side.defender, 6)
  it('keeps by side', () => {
    expect([a, b].filter(spotKeep({ ...base, side: Side.defender }))).toEqual([b])
  })
})

describe('spot ids', () => {
  it('tells two spots of one cell apart and keeps the first id', () => {
    const [x, y, z] = [
      spot(1, Side.defender, 6),
      spot(1, Side.defender, 6),
      spot(2, Side.defender, 6),
    ]
    numberSpots([x, y, z])
    expect(new Set([x, y, z].map(spotId)).size).toBe(3)
    expect(spotId(x)).toBe('1|sova|recon|defender|6')
  })
})

describe('game refs', () => {
  it('reads a ref as date, opponent and map', async () => {
    const { gameItems } = await import('@/components/spots/spot-detail')
    const [g] = gameItems([{ date: '2026-03-04', opponent: 'x', game_number: 2 }], () => 'Team X')
    expect(g.label).toBe('4 Mar 2026 vs Team X, map 2')
  })
})
