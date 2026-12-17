import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { MapRecord, OverviewOut, Rate } from '@/api/generated'
import { Body } from '@/components/overview/overview-body'

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  createFileRoute: () => () => ({}),
}))

const hiddenRate = (unit: string): Rate =>
  ({ x: 0, n: 0, unit, hidden: true, low: null, high: null, thin: true }) as Rate
const map = (name: string) =>
  ({ map: name, maps: hiddenRate('maps'), rounds: hiddenRate('rounds') }) as unknown as MapRecord

describe('Overview totals', () => {
  it('says too few to publish when every map is hidden', () => {
    const o = {
      economy: [],
      maps: [map('ascent'), map('bind')],
      maps_played: 2,
      record: null,
      rounds: 0,
      scope: { maps: 2 },
    } as unknown as OverviewOut
    render(<Body o={o} />)
    expect(screen.queryAllByText('none in this window')).toHaveLength(0)
    expect(screen.getAllByText(/too few maps to publish/).length).toBeGreaterThan(0)
  })

  it('labels each total by its own hidden rows', () => {
    const shown = (unit: string, n: number): Rate =>
      ({ x: n - 1, n, unit, hidden: false, low: 0.2, high: 0.8, thin: false }) as Rate
    const ascent = {
      map: 'ascent',
      maps: shown('maps', 10),
      rounds: shown('rounds', 100),
    } as unknown as MapRecord
    const bind = {
      map: 'bind',
      maps: shown('maps', 10),
      rounds: hiddenRate('rounds'),
    } as unknown as MapRecord
    const o = {
      economy: [],
      maps: [ascent, bind],
      maps_played: 20,
      record: null,
      rounds: 100,
      scope: { maps: 20 },
    } as unknown as OverviewOut
    render(<Body o={o} />)
    expect(screen.getAllByText('Maps won').length).toBeGreaterThan(0)
    expect(screen.queryByText('Maps won (published only)')).toBeNull()
    expect(screen.getAllByText('Rounds won (published only)').length).toBeGreaterThan(0)
  })

  it('keeps the left-out note on a thin total', () => {
    const thin = (unit: string): Rate =>
      ({ x: 2, n: 4, unit, hidden: false, low: 0.1, high: 0.9, thin: true }) as Rate
    const ascent = {
      map: 'ascent',
      maps: thin('maps'),
      rounds: thin('rounds'),
    } as unknown as MapRecord
    const bind = {
      map: 'bind',
      maps: hiddenRate('maps'),
      rounds: thin('rounds'),
    } as unknown as MapRecord
    const o = {
      economy: [],
      maps: [ascent, bind],
      maps_played: 8,
      record: null,
      rounds: 8,
      scope: { maps: 8 },
    } as unknown as OverviewOut
    render(<Body o={o} />)
    expect(screen.getAllByText('Few games: no verdict.').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Left out: Bind/).length).toBeGreaterThan(0)
  })
})
