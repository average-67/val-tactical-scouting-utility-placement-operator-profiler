import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { OperatorOut } from '@/api/generated'
import { TiersBlock } from '@/components/operator/operator-extras'
import { tipAt } from '@/lib/app/tip-target'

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
const tips = (el: Element) => [...el.querySelectorAll<HTMLElement>('[data-tip]')]

it('shows a class on each side and its rounds won, each with its own tooltip', () => {
  render(<TiersBlock o={o} />)
  const sniper = row('Sniper')
  expect(sniper.textContent).toBe('839Sniperwon 57%')
  expect(sniper.dataset.tip).toBe(
    'Sniper\nRounds with one\n27%, 47/172 rounds\nLeague: 24%, 15,930 rounds',
  )
  expect(tips(sniper).map((el) => el.dataset.tip)).toEqual([
    'Attack\n9%, 8/92 rounds',
    'Defence\n49%, 39/80 rounds',
    'Sniper',
    'Rounds won\n57%, 27/47 rounds',
  ])
  expect(tipAt(sniper, true)).toMatchObject({
    rows: [
      { name: 'Attack', value: '9%', note: '8/92 rounds', look: 'bg-side-1' },
      { name: 'Defence', value: '49%', note: '39/80 rounds', look: 'bg-side-2' },
      { name: 'Rounds won', value: '57%', note: '27/47 rounds' },
    ],
  })
})

it('keeps the count of a rare class, and its rounds won as a percent', () => {
  render(<TiersBlock o={o} />)
  expect(row('Heavy').textContent).toBe('32Heavywon 40%')
})

it('names the picture after the class, not after the gun that stands for it', () => {
  render(<TiersBlock o={o} />)
  expect(screen.getAllByRole('img').map((i) => i.getAttribute('alt'))).toEqual(['Sniper', 'Heavy'])
})
