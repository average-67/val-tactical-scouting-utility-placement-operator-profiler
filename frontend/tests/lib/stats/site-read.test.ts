import { describe, expect, it } from 'vitest'
import type { Rate, SiteReadOut } from '@/api/generated'
import { makeRate } from '@/lib/stats/rate'
import { siteRows, strongest } from '@/lib/stats/site-read'

const r = (x: number, n: number, thin = false): Rate => ({ ...makeRate(x, n, 'rounds'), thin })
const band = (rate: Rate, low: number, high: number): Rate => ({ ...rate, low, high })
const cell = (by_s: number, area: string, rounds: Rate, hits: [string, Rate][]) => ({
  by_s,
  area,
  rounds,
  hits: hits.map(([site, rate]) => ({ site, rate })),
})

const out = {
  cells: [
    cell(20, 'Attacker spawn', r(28, 53), [
      ['South site', band(r(16, 28), 0.45, 0.7)],
      ['North site', r(8, 28)],
    ]),
    cell(20, 'mixed', r(6, 53), [['South site', r(5, 6, true)]]),
    cell(40, 'North site', r(3, 37, true), [['North site', r(3, 3, true)]]),
  ],
  league: [
    cell(20, 'Attacker spawn', r(500, 900), [['South site', band(r(200, 500), 0.36, 0.44)]]),
  ],
} as unknown as SiteReadOut

describe('siteRows', () => {
  it('keeps the largest area per time with its league site', () => {
    const rows = siteRows(out)
    expect(rows.map((x) => [x.by_s, x.area])).toEqual([
      [20, 'Attacker spawn'],
      [40, 'North site'],
    ])
    expect(rows[0].hits[0].league?.x).toBe(200)
    expect(rows[0].hits[1].league).toBeNull()
  })
  it('names no strongest read from thin cells', () => {
    expect(strongest(siteRows(out))?.hit.site).toBe('South site')
    expect(strongest(siteRows(out).slice(1))).toBeUndefined()
  })
  it('names no read when the rate is not clearly above the league', () => {
    const close = {
      ...out,
      league: [
        cell(20, 'Attacker spawn', r(500, 900), [['South site', band(r(260, 500), 0.4, 0.6)]]),
      ],
    } as unknown as SiteReadOut
    expect(strongest(siteRows(close))).toBeUndefined()
  })
})
