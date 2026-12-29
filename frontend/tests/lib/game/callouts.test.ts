import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { calloutUv, mapLabels, placeAt, type Taken } from '@/lib/game/callouts'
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

const over = (box: Taken, at: { u: number; v: number }) =>
  Math.abs(box.u - at.u) < box.w && Math.abs(box.v - at.v) < box.h

it('hides no dot under the name of another place', () => {
  const hidden = [...MAPS].flatMap((m) => {
    const places = mapLabels(m).filter((l) => !l.site)
    return places.filter((l) => places.some((o) => o !== l && over(o.box, l.at)))
  })
  expect(hidden.map((l) => l.text)).toEqual([])
})

it('names every place of every map: none is cut and no two touch', () => {
  const missing = [...MAPS].flatMap((m) => {
    const texts = new Set(mapLabels(m).map((l) => l.text))
    return copy[m as keyof typeof copy]
      .map(([name]) => String(name))
      .filter((name) => !name.endsWith(' Site') && !texts.has(name))
  })
  expect(missing).toEqual([])
  for (const m of MAPS) {
    const boxes = mapLabels(m)
      .filter((l) => !l.site)
      .map((l) => l.box)
    const touching = boxes.filter((a, i) =>
      boxes
        .slice(i + 1)
        .some((b) => Math.abs(a.u - b.u) < a.w + b.w && Math.abs(a.v - b.v) < a.h + b.h),
    )
    expect(touching).toEqual([])
    for (const b of boxes) {
      expect(Math.min(b.u - b.w, b.v - b.h)).toBeGreaterThanOrEqual(0)
      expect(Math.max(b.u + b.w, b.v + b.h)).toBeLessThanOrEqual(1)
    }
  }
})

it('finds a place by its name', () => {
  expect(calloutUv('lotus', 'B Site')).toEqual({ u: 0.4827, v: 0.433 })
  expect(calloutUv('lotus', 'nowhere')).toBeUndefined()
})

it('names the place nearest to a point', () => {
  expect(placeAt('lotus', 0.28, 0.62)).toBe('C Mound')
  expect(placeAt('nowhere', 0.5, 0.5)).toBe('Open ground')
})
