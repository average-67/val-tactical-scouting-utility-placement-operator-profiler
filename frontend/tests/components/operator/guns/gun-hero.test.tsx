import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { OperatorOut } from '@/api/generated'
import { GunHero } from '@/components/operator/guns/gun-hero'
import { WeaponHero } from '@/components/operator/operator-sections'
import type { PickedGun } from '@/components/operator/guns/use-gun-map'

const share = (count: number, total: number) => ({ count, total })
const row = (weapon: string, buy: string, held: number, total: number) => ({
  weapon,
  buy,
  held: share(held, total),
  won: share(held / 2, held),
  league_held: share(30, 100),
  league_won: share(50, 100),
})

vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  usePlayers: () => ({
    data: {
      status: 200,
      data: {
        gun_wins: [
          row('phantom', 'full', 60, 100),
          row('vandal', 'full', 30, 100),
          row('vandal', 'half', 10, 40),
          row('stinger', 'half', 20, 40),
        ],
        players: [
          {
            name: 'OXY',
            guns: [{ kind: 'rifle', weapon: 'vandal', rounds: share(80, 100) }],
            weapon_kills: [
              { weapon: 'ability', kills: share(50, 200) },
              { weapon: 'vandal', kills: share(90, 200) },
            ],
          },
        ],
      },
    },
  }),
}))
vi.mock('@/hooks/data/use-lineup', () => ({
  useLineup: () => ({ lineup: [{ name: 'OXY' }], player: () => undefined }),
}))
vi.mock('@/hooks/address/use-links', () => ({ useLinks: () => ({ agent: () => undefined }) }))
vi.mock('@/hooks/data/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))

afterEach(cleanup)

const read = () => document.body.textContent

it('says how much the team has a gun, in the buy they have it most', () => {
  render(<GunHero team="c9" gun="vandal" />)
  expect(read()).toContain('A gun they use')
  expect(read()).toContain('It is their number 2 gun in full buys.')
  expect(read()).toMatch(/Held in full buys30%30\/100 rounds/)
  cleanup()
  render(<GunHero team="c9" gun="stinger" />)
  expect(read()).toMatch(/main gun in force buys.*50%20\/40 rounds/)
})

it('counts the one player of the filter, and says when nobody had the gun', () => {
  render(<GunHero team="c9" gun="vandal" player="OXY" />)
  expect(read()).toContain('A gun OXY uses')
  expect(read()).toMatch(/Of their rifle rounds80%80\/100 rounds.*Of their kills45%90\/200 kills/)
  cleanup()
  render(<GunHero team="c9" gun="phantom" player="OXY" />)
  expect(read()).toContain('OXY never held the Phantom in this window.')
  cleanup()
  render(<GunHero team="c9" gun="ares" />)
  expect(read()).toContain('Nobody held the Ares in this window.')
})

it('never puts one name on the numbers of the whole team', () => {
  const o = {
    main_holder: 'yay',
    by_agent: [],
    hold: { attacker: share(20, 100), defender: share(20, 100) },
    won_with: share(20, 40),
    won_without: share(60, 160),
    opening_duels: share(5, 10),
  } as unknown as OperatorOut
  const g = { gun: 'marshal', held: 'marshal', thin: false, kills: [], o } as unknown as PickedGun
  render(<WeaponHero g={g} player="OXY" agent="jett" />)
  expect(screen.getByText('yay')).toBeTruthy()
  expect(read()).toContain(
    'These are the team\'s numbers. OXY\'s own are in "Guns OXY uses" below.',
  )
})
