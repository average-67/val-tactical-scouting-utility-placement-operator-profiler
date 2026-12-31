import { expect, it } from 'vitest'
import type { OneRoundOut } from '@/api/generated'
import { aliveAt, killText, playerAt, sidesOf, spikeText } from '@/components/match/round-facts'

const path = (who: 'team' | 'opponent', name: string) => ({
  who,
  name,
  agent: null,
  steps: [],
  gun: null,
  sidearm: null,
  kills: 0,
  deaths: 0,
  assists: 0,
})
const at = { u: 0.5, v: 0.5 }
const one = {
  side: 'defender',
  paths: [path('team', 'Ann'), path('team', 'Bo'), path('opponent', 'Ann')],
  kills: [
    {
      ...at,
      t: 20,
      who: 'opponent',
      killer: 'Ann',
      victim: 'Bo',
      weapon: null,
      ability: 'blaze',
      assists: [],
      origin: null,
    },
    {
      ...at,
      t: 41,
      who: 'team',
      killer: 'Ann',
      victim: 'Ann',
      weapon: 'vandal',
      ability: null,
      assists: ['Bo'],
      origin: null,
    },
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

it('says each kill and the spike, and counts a player up to the second', () => {
  expect(one.kills.map(killText)).toEqual([
    'Ann killed Bo with Blaze',
    'Ann killed Ann with Vandal',
  ])
  expect(one.spike.map(spikeText)).toEqual(['Somebody planted the spike'])
  expect(playerAt(one, { who: 'team', name: 'Bo' }, 41)).toEqual({
    kills: 0,
    deaths: 1,
    assists: 1,
  })
})
