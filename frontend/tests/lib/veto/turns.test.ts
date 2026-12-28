import { expect, it } from 'vitest'
import type { HistorySeries, ReplayOut } from '@/api/generated'
import { poolOf, vetoTurns } from '@/lib/veto/turns'

const step = (n: number, kind: string, played: string[], shown: string[]) => ({
  step: n,
  who: n % 2 ? 'team' : 'opponent',
  kind,
  played,
  shown,
  hit: shown.length ? played.includes(shown[0]) : null,
})

it('asks for the steps we named a map for, and keeps every earlier map as known', () => {
  const replay = {
    steps: [
      step(1, 'ban', ['haven'], ['lotus']),
      step(2, 'ban', ['abyss'], []),
      step(3, 'pick', ['lotus', 'split'], ['split']),
    ],
  } as unknown as ReplayOut
  const turns = vetoTurns(replay)
  expect(turns.map((t) => [t.taken, t.list])).toEqual([
    [['haven'], ['lotus']],
    [['lotus', 'split'], ['split']],
  ])
  expect(turns[1].before.flatMap((s) => s.played)).toEqual(['haven', 'abyss'])
})

it('reads the pool of a series from its veto', () => {
  const veto = [{ map: 'split' }, { map: 'abyss' }]
  expect(poolOf({ veto } as HistorySeries)).toEqual(['abyss', 'split'])
  expect(poolOf({} as HistorySeries)).toEqual([])
})
