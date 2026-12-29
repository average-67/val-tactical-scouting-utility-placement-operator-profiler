import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { MapRecord } from '@/api/generated'

vi.mock('@tanstack/react-router', () => ({ Link: () => null, useSearch: () => ({}) }))
vi.mock('@/hooks/use-links', () => ({
  useLinks: () => ({ map: (map: string) => ({ to: `/maps/${map}` }) }),
}))
const flag = { kind: 'operator_agent', subject: 'jett', side: null, count: 9, total: 10 }
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useFlags: () => ({ data: { status: 200, data: { flags: [flag] } } }),
  useHabits: () => ({ data: undefined }),
  useOperator: () => ({ data: undefined }),
}))
vi.mock('@/hooks/use-accuracy', () => ({
  useAccuracyRows: () => ({
    habit: () => undefined,
    habitRow: () => undefined,
    row: () => undefined,
  }),
}))
vi.mock('@/components/shared/use-top', () => ({
  useTop: (_: string, rows: unknown[]) => ({ rows }),
}))
vi.mock('@/components/shared/bars', () => ({ BarList: () => null }))

import { FlagsBlock } from '@/components/habits/flags-block'
import { MapsBlock } from '@/components/start/maps-block'

afterEach(cleanup)

const maps = [{ map: 'lotus', maps: { count: 9, total: 12 } }] as MapRecord[]

it('says both sides on the blocks a side does not cut, only when a side is chosen', () => {
  render(<FlagsBlock team="a" bothSides />)
  render(<MapsBlock maps={maps} bothSides />)
  expect(screen.getAllByText(/Both sides\.$/)).toHaveLength(2)
  cleanup()
  render(<FlagsBlock team="a" />)
  render(<MapsBlock maps={maps} />)
  expect(screen.queryByText(/Both sides/)).toBeNull()
})
