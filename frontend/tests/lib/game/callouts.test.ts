import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { calloutUv, type MapLabel, mapLabels, placeAt, type Taken } from '@/lib/game/callouts'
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

const WIDE = 532
const LOTUS_SITES = new Map(['A Site', 'B Site', 'C Site'].map((name) => [name, '46%']))
const namesOf = (labels: MapLabel[]) => labels.filter((l) => !l.site)
const over = (a: Taken, b: Taken) =>
  Math.abs(a.u - b.u) < a.w + b.w && Math.abs(a.v - b.v) < a.h + b.h
const gapTo = (box: Taken, at: { u: number; v: number }) =>
  Math.hypot(
    Math.max(0, Math.abs(box.u - at.u) - box.w),
    Math.max(0, Math.abs(box.v - at.v) - box.h),
  )

it('names every place of every map at the usual width, and nearly all on a small one', () => {
  const missing = (width?: number) =>
    [...MAPS].flatMap((m) => {
      const texts = new Set(mapLabels(m, [], undefined, width).map((l) => l.text))
      return copy[m as keyof typeof copy]
        .map(([name]) => String(name))
        .filter((name) => !name.endsWith(' Site') && !texts.has(name))
    })
  expect(missing(WIDE)).toEqual([])
  expect(missing().length).toBeLessThan(10)
})

it.each([430, WIDE, 640])('cuts no name and lets no two touch on a map %i px wide', (width) => {
  for (const m of MAPS) {
    const boxes = mapLabels(m, [], undefined, width).map((l) => l.box)
    expect(boxes.filter((a, i) => boxes.slice(i + 1).some((b) => over(a, b)))).toEqual([])
    for (const b of boxes) {
      expect(Math.min(b.u - b.w, b.v - b.h)).toBeGreaterThanOrEqual(0)
      expect(Math.max(b.u + b.w, b.v + b.h)).toBeLessThanOrEqual(1)
    }
  }
})

it.each([430, WIDE, 640])('puts each name nearest to its own dot at %i px', (width) => {
  const strayed = [...MAPS].flatMap((m) => {
    const names = namesOf(mapLabels(m, [], undefined, width))
    return names.filter((l) =>
      names.some((o) => o !== l && gapTo(l.box, o.at) <= gapTo(l.box, l.at)),
    )
  })
  expect(strayed.map((l) => l.text)).toEqual([])
})

it('keeps names off the percent of a site, and the percent on the map', () => {
  const lotus = mapLabels('lotus', [], LOTUS_SITES, WIDE)
  const sites = lotus.filter((l) => l.site)
  expect(sites.map((l) => l.countOver)).toEqual([false, false, false])
  expect(namesOf(lotus).filter((l) => sites.some((s) => over(s.box, l.box)))).toEqual([])
  const [low] = mapLabels('abyss', [], new Map([['B Site', '53%']]), WIDE).filter((l) => l.count)
  expect(low).toMatchObject({ text: 'B', countOver: true })
})

it('moves the letter of a site off the mark that stands there', () => {
  const { u, v } = calloutUv('lotus', 'C Site')!
  const mark = { u, v, w: 0.04, h: 0.04 }
  const c = mapLabels('lotus', [mark]).find((l) => l.text === 'C')!
  expect(over(c.box, mark)).toBe(false)
  expect(Math.hypot(c.u - u, c.v - v)).toBeLessThan(0.16)
})

it('puts the letter of a site where the marks cover it least when no place is free', () => {
  const { u, v } = calloutUv('lotus', 'C Site')!
  const crowd = { u, v, w: 0.13, h: 0.13 }
  const c = mapLabels('lotus', [crowd]).find((l) => l.text === 'C')!
  expect(over(c.box, crowd)).toBe(true)
  expect(Math.hypot(c.u - u, c.v - v)).toBeGreaterThan(0.1)
})

it('finds a place by its name', () => {
  expect(calloutUv('lotus', 'B Site')).toEqual({ u: 0.4827, v: 0.433 })
  expect(calloutUv('lotus', 'nowhere')).toBeUndefined()
})

it('names the place nearest to a point', () => {
  expect(placeAt('lotus', 0.28, 0.62)).toBe('C Mound')
  expect(placeAt('nowhere', 0.5, 0.5)).toBe('Open ground')
})
