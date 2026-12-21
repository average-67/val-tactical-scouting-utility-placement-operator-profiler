import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { calloutUv, mapLabels } from '@/lib/game/callouts'
import copy from '@/lib/game/callouts.json'
import { MAPS } from '@/lib/game/val-assets'

it('is the same file as the backend one', () => {
  const own = readFileSync('../backend/src/val_scout/data/callouts.json', 'utf8')
  expect(copy).toEqual(JSON.parse(own))
})

it('names the sites of every map by their letter and never drops one', () => {
  for (const m of MAPS) expect(mapLabels(m).filter((l) => l.site).length).toBeGreaterThan(1)
  expect(
    mapLabels('lotus')
      .filter((l) => l.site)
      .map((l) => l.text)
      .sort(),
  ).toEqual(['A', 'B', 'C'])
})

it('finds a place by its name', () => {
  expect(calloutUv('lotus', 'B Site')).toEqual({ u: 0.5029, v: 0.4593 })
  expect(calloutUv('lotus', 'nowhere')).toBeUndefined()
})
