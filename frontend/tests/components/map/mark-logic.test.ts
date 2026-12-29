import { describe, expect, it } from 'vitest'
import { layOut, markBox, markLabel, nextIndex } from '@/components/map/mark-logic'
import type { MapPoint } from '@/components/map/use-map-view'

const point = (extra: Partial<MapPoint> = {}): MapPoint => ({
  id: 'a',
  u: 0,
  v: 0,
  weight: 1,
  label: 'A site',
  ...extra,
})

describe('layOut', () => {
  const crowd = Array.from({ length: 10 }, (_, i) =>
    point({
      id: String(i),
      u: 0.98,
      v: i < 6 ? 0.5 : 0.55,
      weight: 20 - i,
      agent: 'Sova',
      tag: 'Xeppaa',
    }),
  )
  const meet = (a: number[], b: number[]) =>
    Math.abs(a[0] - b[0]) < (a[2] + b[2]) / 2 && Math.abs(a[1] - b[1]) < (a[3] + b[3]) / 2

  it.each([292, 500, 640])('lays no mark or name over another on a map %i px wide', (width) => {
    const { marks, names } = layOut(crowd, 20, width)
    const boxes = marks.map((p) => {
      const { w, h } = markBox(p, 20)
      return [p.u * width, p.v * width, w, h]
    })
    const all = [...boxes, ...[...names.values()].map((b) => [b.x, b.y, b.w, b.h])]
    expect(all.flatMap((a, i) => all.slice(i + 1).filter((b) => meet(a, b)))).toEqual([])
    expect(
      all.every(
        ([x, y, w, h]) => x >= w / 2 && x + w / 2 <= width && y >= h / 2 && y + h / 2 <= width,
      ),
    ).toBe(true)
  })

  it('finds room for ten of the widest marks in one corner', () => {
    const guns = Array.from({ length: 10 }, (_, i) => point({ id: String(i), weapon: 'operator' }))
    const boxes = layOut(guns, 1, 500).marks.map((p) => {
      const { w, h } = markBox(p, 1)
      return [p.u * 500, p.v * 500, w, h]
    })
    expect(boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => meet(a, b)))).toEqual([])
  })

  it('leaves the first mark on its place and moves the next one beside it', () => {
    const two = [point({ u: 0.5, v: 0.5 }), point({ id: 'b', u: 0.5, v: 0.5 })]
    const [a, b] = layOut(two, 1, 500).marks
    expect([a.u, a.v]).toEqual([0.5, 0.5])
    expect(Math.hypot(b.u - 0.5, b.v - 0.5) * 500).toBeCloseTo(33, 0)
  })
})

describe('nextIndex', () => {
  it('moves forward on ArrowRight and ArrowDown', () => {
    expect(nextIndex('ArrowRight', 1, 4)).toBe(2)
    expect(nextIndex('ArrowDown', 1, 4)).toBe(2)
  })
  it('moves back on ArrowLeft and ArrowUp', () => {
    expect(nextIndex('ArrowLeft', 2, 4)).toBe(1)
    expect(nextIndex('ArrowUp', 2, 4)).toBe(1)
  })
  it('jumps to the ends with Home and End', () => {
    expect(nextIndex('Home', 2, 4)).toBe(0)
    expect(nextIndex('End', 1, 4)).toBe(3)
  })
  it('stays put at the edges and on other keys', () => {
    expect(nextIndex('ArrowLeft', 0, 4)).toBeUndefined()
    expect(nextIndex('ArrowRight', 3, 4)).toBeUndefined()
    expect(nextIndex('Home', 0, 4)).toBeUndefined()
    expect(nextIndex('End', 3, 4)).toBeUndefined()
    expect(nextIndex('a', 1, 4)).toBeUndefined()
    expect(nextIndex('End', 0, 0)).toBeUndefined()
  })
})

describe('markLabel', () => {
  it('is the label alone for a bare point', () => {
    expect(markLabel(point(), 'rounds')).toBe('A site')
  })
  it('adds the side and the rate', () => {
    const p = point({
      side: 'attacker',
      rate: { count: 3, total: 8 },
    })
    expect(markLabel(p, 'rounds')).toBe('A site, attack, 38% (3/8 rounds)')
  })
})
