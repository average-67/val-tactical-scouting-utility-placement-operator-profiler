import { expect, it } from 'vitest'
import type { OneRoundOut } from '@/api/generated'
import { aliveAt, eventsOf, sidesOf } from '@/components/match/round-facts'

const path = (who: 'team' | 'opponent', name: string) => ({ who, name, agent: null, steps: [] })
const at = { u: 0.5, v: 0.5 }
const one = {
  side: 'defender',
  paths: [path('team', 'Ann'), path('team', 'Bo'), path('opponent', 'Ann')],
  kills: [
    { ...at, t: 20, who: 'opponent', killer: 'Ann', victim: 'Bo', weapon: null },
    { ...at, t: 41, who: 'team', killer: 'Ann', victim: 'Ann', weapon: 'vandal' },
  ],
  spike: [{ ...at, t: 30, who: 'opponent', name: null, act: 'planted' }],
} satisfies Partial<OneRoundOut>

it('gives the opponent the other side', () => {
  expect(sidesOf(one)).toEqual({ team: 'defender', opponent: 'attacker' })
})

it('counts who is alive, also when both teams have a player of the same name', () => {
  expect([19, 20, 41].map((t) => [aliveAt(one, 'team', t), aliveAt(one, 'opponent', t)])).toEqual([
    [2, 1],
    [1, 1],
    [1, 0],
  ])
})

it('lists the kills and the spike in time order', () => {
  expect(eventsOf(one).map((e) => e.text)).toEqual([
    'Ann killed Bo',
    'Somebody planted the spike',
    'Ann killed Ann',
  ])
})
