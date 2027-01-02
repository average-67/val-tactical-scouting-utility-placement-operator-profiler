import { expect, it } from 'vitest'
import { adrByEvent, kdByEvent } from '@/lib/stats/player-form'

const at = (event: string, maps: number, kills: number, deaths: number) => ({
  event,
  won: { count: 1, total: maps },
  kills,
  deaths,
  rounds: 0,
  damage: 0,
})

it('gives one K/D for each event and joins an event of too few maps with the next', () => {
  const events = [at('A', 8, 100, 100), at('B', 3, 10, 20), at('C', 9, 50, 20), at('D', 8, 30, 60)]
  expect(kdByEvent(events)).toEqual([
    { name: 'A', maps: 8, kd: 1 },
    { name: 'B to C', maps: 12, kd: 1.5 },
    { name: 'D', maps: 8, kd: 0.5 },
  ])
})

it('draws no line over too few events', () => {
  expect(kdByEvent([at('A', 20, 10, 10)])).toEqual([])
})

it('gives damage a round only where the rounds are known', () => {
  const known = (event: string, damage: number) => ({ ...at(event, 9, 1, 1), rounds: 20, damage })
  const events = [known('A', 2800), at('B', 9, 1, 1), known('C', 3000), known('D', 2600)]
  expect(adrByEvent(events).map((e) => [e.name, e.adr])).toEqual([
    ['A', 140],
    ['C', 150],
    ['D', 130],
  ])
})
