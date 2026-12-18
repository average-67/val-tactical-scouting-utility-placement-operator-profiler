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
})
