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

const row = (name: string) => screen.getByText(name).closest('li')!

it('shows a class on each side and its rounds won, with the counts in the tooltip', () => {
  render(<TiersBlock o={o} />)
  expect(row('Sniper').textContent).toBe('839Sniperwon 57% (27/47)')
  expect(row('Sniper').dataset.tip).toBe(
    [
      'Sniper',
      'Attack: 9% (8/92 rounds)',
      'Defence: 49% (39/80 rounds)',
      'Both sides: 27% (47/172 rounds)',
      '3 points more than the league (24%, 15,930 rounds)',
      'Won: 57% (27/47 rounds)',
    ].join('\n'),
  )
})

it('keeps the count of a rare class, and shows few rounds as a count', () => {
  render(<TiersBlock o={o} />)
  expect(row('Heavy').textContent).toBe('32Heavywon 2/5')
})

it('names the picture after the class, not after the gun that stands for it', () => {
  render(<TiersBlock o={o} />)
  expect(screen.getAllByRole('img').map((i) => i.getAttribute('alt'))).toEqual(['Sniper', 'Heavy'])
})
