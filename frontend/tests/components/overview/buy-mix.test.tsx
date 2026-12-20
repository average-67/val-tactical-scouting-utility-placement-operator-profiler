import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { BuyRecord } from '@/api/generated'
import { BuyMix } from '@/components/overview/buy-mix'

const rec = (buy: string, total: number) =>
  ({ buy, won: { count: 1, total } }) as unknown as BuyRecord

it('shows each buy as x of all rounds', () => {
  render(<BuyMix economy={[rec('eco', 20), rec('full', 80)]} />)
  expect(screen.getByText(/20 of 100 rounds/)).toBeTruthy()
  expect(screen.getByText(/80 of 100 rounds/)).toBeTruthy()
})
