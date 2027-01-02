import { expect, it } from 'vitest'
import { heatCells, heatFaces, heatPlaces } from '@/lib/map/heat'

it('adds up the counts of one square, busiest first', () => {
  const rows = [
    { u: 0.1, v: 0.1, count: 2 },
    { u: 0.5, v: 0.5, count: 4 },
    { u: 0.1, v: 0.1, count: 3 },
    { u: 0.9, v: 0.9, count: 0 },
  ]
  expect(heatCells(rows).map((c) => c.count)).toEqual([5, 4])
})

it('names each place with its share of everything drawn', () => {
  const [first] = heatPlaces('lotus', [
    { u: 0.5, v: 0.5, count: 3 },
    { u: 0.51, v: 0.5, count: 1 },
  ])
  expect(first.share).toEqual({ count: 4, total: 4 })
})

it('puts a face on the busiest square of a place: who was there longest in all of it', () => {
  const at = { u: 0.5, v: 0.5 }
  const beside = { u: 0.51, v: 0.5 }
  const [face] = heatFaces('lotus', [
    { ...at, count: 5, player: 'OXY', agent: 'jett' },
    { ...at, count: 4, player: 'v1c', agent: 'omen' },
    { ...beside, count: 3, player: 'v1c', agent: 'omen' },
  ])
  expect(face).toMatchObject({ ...at, tag: 'v1c', agent: 'Omen', rate: { count: 12, total: 12 } })
})
