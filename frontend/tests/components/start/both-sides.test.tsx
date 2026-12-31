import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

vi.mock('@tanstack/react-router', () => ({ Link: () => null, useSearch: () => ({}) }))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({ map: (map: string) => ({ to: `/maps/${map}` }) }),
}))
const flag = { kind: 'operator_agent', subject: 'jett', side: null, count: 9, total: 10 }
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useFlags: () => ({ data: { status: 200, data: { flags: [flag] } } }),
  useHabits: () => ({ data: undefined }),
  useOperator: () => ({ data: undefined }),
}))
vi.mock('@/hooks/data/use-accuracy', () => ({
  useAccuracyRows: () => ({
    habit: () => undefined,
    habitRow: () => undefined,
    row: () => undefined,
  }),
}))

import { FlagsBlock } from '@/components/habits/flags-block'

afterEach(cleanup)

it('says both sides on the block a side does not cut, only when a side is chosen', () => {
  render(<FlagsBlock team="a" bothSides />)
  expect(screen.getAllByText(/Both sides\.$/)).toHaveLength(1)
  cleanup()
  render(<FlagsBlock team="a" />)
  expect(screen.queryByText(/Both sides/)).toBeNull()
})
