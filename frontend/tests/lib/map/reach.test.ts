import { describe, expect, it } from 'vitest'
import type { SightLine, Spot } from '@/api/generated'
import { castReach, sightReach } from '@/lib/map/reach'

const metre = 0.01
// every point is open: nothing stops an eye or a throw but the edge of the map
const open = { size: 100, open: new Uint8Array(100 * 100).fill(1) }
// a wall from top to bottom at u = 0.7
const walled = { size: 100, open: open.open.map((_, i) => (i % 100 === 70 ? 0 : 1)) }

const spot = (ability: string, bearing: number | null, pitch = 0) =>
  ({
    cell: 210, // the middle of the map: u, v = 0.525
    side: 'attacker',
    ability,
    aim: { bearing, pitch },
  }) as Spot

describe('castReach', () => {
  it('stops a throw at the wall on its line and calls it a guess', () => {
    const r = castReach('a', spot('snake-bite', 0), { metre, floor: walled })
    expect(r.guess).toBe(true)
    expect(r.end!.x).toBeGreaterThan(69)
    expect(r.end!.x).toBeLessThan(71)
    expect(r.radius).toBeCloseTo(4.5)
  })

  it('lets a gas wall through walls and stops a fire wall at them', () => {
    const gas = castReach('a', spot('toxic-screen', 180), { metre, floor: walled })
    const right = castReach('a', spot('toxic-screen', 0), { metre, floor: walled })
    const fire = castReach('a', spot('blaze', 0), { metre, floor: walled })
    expect(right.end!.x - right.u * 100).toBeCloseTo(60)
    expect(gas.u * 100 - gas.end!.x).toBeCloseTo(60)
    expect(fire.end!.x).toBeLessThan(71)
    expect(gas.guess).toBeUndefined()
  })

  it('sets a trap down where the aim meets the floor, never past its range', () => {
    const near = castReach('a', spot('alarmbot', 0, -45), { metre, floor: open })
    const far = castReach('a', spot('alarmbot', 0), { metre, floor: open })
    // eyes 1.6 m up, looking 45 degrees down
    expect(near.end!.x - near.u * 100).toBeCloseTo(1.6)
    expect(far.end!.x - far.u * 100).toBeCloseTo(10)
  })

  it('draws nothing for a smoke set on the tactical map or a cast without an aim', () => {
    expect(castReach('a', spot('sky-smoke', 0), { metre }).end).toBeUndefined()
    expect(castReach('a', spot('trapwire', null), { metre }).end).toBeUndefined()
  })
})

it('cuts a sight line at a wall but keeps the usual kill where it was', () => {
  const line = { cell: 210, side: 'defender', bearing: 0, spread: 10, reach: 0.1 } as SightLine
  const r = sightReach('a', line, { metre, floor: walled }, 100)
  const xs = [...r.area!.matchAll(/[ML]([\d.]+) /g)].map((m) => Number(m[1]))
  expect(Math.max(...xs)).toBeLessThan(71)
  expect(r.end!.x - r.u * 100).toBeCloseTo(10)
})
