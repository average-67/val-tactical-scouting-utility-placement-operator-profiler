import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { OperatorOut } from '@/api/generated'
import { TiersBlock } from '@/components/operator/operator-extras'

afterEach(cleanup)

const share = (count: number, total: number) => ({ count, total })
const o = {
  tiers: [
    {
      tier: 'sniper',
      held: share(47, 172),
      won: share(27, 47),
      by_side: { attacker: share(8, 92), defender: share(39, 80) },
      league_held: share(3790, 15930),
    },
    {
      tier: 'heavy',
      held: share(5, 961),
      won: share(2, 5),
      by_side: { attacker: share(3, 475), defender: share(2, 486) },
      league_held: share(2595, 79268),
    },
  ],
} as unknown as OperatorOut

const row = (name: RegExp) => screen.getByRole('button', { name }).textContent

it('shows a class on each side and its rounds won, with the counts in the tooltip', () => {
  render(<TiersBlock o={o} />)
  expect(row(/^Sniper/)).toBe('Sniper9%49%57%')
  expect(screen.getByText(/^Sniper Attack/).textContent).toBe(
    [
      'Sniper',
      'Attack: 9% (8/92 rounds)',
      'Defence: 49% (39/80 rounds)',
      'Both sides: 27% (47/172 rounds)',
      '3 points more than the league (24%, 15930 rounds)',
      'Won: 57% (27/47 rounds)',
    ].join('\n'),
  )
})

it('shows a rare class as under 1%, and few rounds as a count', () => {
  render(<TiersBlock o={o} />)
  expect(row(/^Heavy/)).toBe('Heavy1%<1%2/5')
})
