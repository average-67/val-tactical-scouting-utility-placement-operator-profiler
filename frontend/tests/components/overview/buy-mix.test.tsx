import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { BuyRecord } from '@/api/generated'
import { BuyMix } from '@/components/overview/buy-mix'

const rec = (buy: string, total: number) =>
  ({ buy, won: { count: 1, total } }) as unknown as BuyRecord

it('names each buy as x of all rounds for readers of the bar', () => {
  render(<BuyMix economy={[rec('eco', 20), rec('full', 80)]} />)
  expect(screen.getByRole('img', { name: /20 of 100 rounds/ })).toBeTruthy()
  expect(screen.getByRole('img', { name: /80 of 100 rounds/ })).toBeTruthy()
})
