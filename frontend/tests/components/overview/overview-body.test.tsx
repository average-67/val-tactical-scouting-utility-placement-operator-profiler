import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { MapRecord, OverviewOut } from '@/api/generated'
import { Body } from '@/components/overview/overview-body'

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  createFileRoute: () => () => ({}),
}))

const none = { count: 0, total: 0 }
const map = (name: string) => ({ map: name, maps: none, rounds: none }) as unknown as MapRecord

describe('Overview totals', () => {
  it('shows no map as standing out when no map has rounds', () => {
    const o = {
      economy: [],
      maps: [map('ascent'), map('bind')],
      maps_played: 2,
      record: null,
      rounds: 0,
      games: 2,
    } as unknown as OverviewOut
    render(<Body o={o} />)
    expect(screen.getByText(/No map stands out/)).toBeTruthy()
  })
})
