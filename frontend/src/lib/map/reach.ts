import type { SightLine, Side, Spot } from '@/api/generated'
import { ABILITY_SIZES } from '@/lib/game/ability-sizes'
import { cellToUv } from './layer'
import { type Floor, sightLength, standPoint } from './walls'

export type Point = { x: number; y: number }

// What one mark reaches, in hundredths of the map: guns and utility draw the same parts. `area` is
// everything it can reach, `core` the part it does, `end` where it ends up.
export type Reach = {
  id: string
  side: Side
  // where the mark itself stands, 0..1
  u: number
  v: number
  area?: string
  core?: string
  end?: Point
  // the size of what lands, round `end`
  radius?: number
  // an estimate: drawn dashed
  guess?: boolean
}

export type ReachView = {
  floor?: Floor | null
  // one metre as a share of the map's width
  metre: number
  grid?: number
}

const RAY = 2 // degrees between two rays of a cone
const THROW = 4 // degrees each side of a throw's line
const FAR = 40 // metres: a throw with no wall in its way is drawn this far
const EYES = 1.6 // metres above the floor

const at = (u: number, v: number, deg: number, r: number): Point => {
  const a = (deg * Math.PI) / 180
  return { x: 100 * (u + r * Math.cos(a)), y: 100 * (v + r * Math.sin(a)) }
}

const path = (points: Point[]) =>
  `${points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('')}Z`

// a fan of rays from a point, each cut at the first wall, and the same no longer than `usual`
function fan(
  { u, v, deg, spread }: { u: number; v: number; deg: number; spread: number },
  far: number,
  usual: number,
  floor?: Floor | null,
) {
  const n = Math.ceil((2 * spread) / RAY)
  const rays = Array.from({ length: n + 1 }, (_, i) => {
    const d = deg - spread + (i * 2 * spread) / n
    return { d, r: floor ? sightLength(floor, u, v, d, far) : usual }
  })
  const start = { x: 100 * u, y: 100 * v }
  return {
    area: path([start, ...rays.map((x) => at(u, v, x.d, x.r))]),
    core: path([start, ...rays.map((x) => at(u, v, x.d, Math.min(x.r, usual)))]),
  }
}

// Where a gun's holder looks from one place: all they see before a wall (or the gun's range), and
// the part up to their usual kill.
export function sightReach(id: string, s: SightLine, view: ReachView, gunMetres: number): Reach {
  const { floor, metre, grid = 20 } = view
  const cell = cellToUv(s.cell, grid)
  const { u, v } = floor ? standPoint(floor, cell, 1 / grid, s.bearing, s.reach) : cell
  const far = Math.max(s.reach, gunMetres * metre)
  // the usual kill sits on the open line nearest to the aim: the aim is a mean, and may cross a wall
  const kill = Array.from({ length: s.spread + 1 }, (_, i) => [s.bearing + i, s.bearing - i])
    .flat()
    .map((deg) => ({ deg, r: floor ? sightLength(floor, u, v, deg, s.reach) : s.reach }))
    .reduce((best, x) => (x.r > best.r + 0.005 ? x : best))
  return {
    id,
    side: s.side,
    u,
    v,
    ...fan({ u, v, deg: s.bearing, spread: s.spread }, far, s.reach, floor),
    end: at(u, v, kill.deg, kill.r),
  }
}

// a strip `width` wide from a point along `deg`, or across it when `across`
const strip = (u: number, v: number, deg: number, [length, width]: [number, number]) => {
  const side = (r: number, k: number) => {
    const p = at(u, v, deg, r)
    const q = at(0, 0, deg + 90, (k * width) / 2)
    return { x: p.x + q.x, y: p.y + q.y }
  }
  return path([side(0, 1), side(length, 1), side(length, -1), side(0, -1)])
}

// Where one repeated cast goes. The data has the caster's place and aim, never the landing: a wall
// or a placed trap follows from them, a throw's distance is a guess (the first wall on its line).
export function castReach(id: string, s: Spot, view: ReachView): Reach {
  const { floor, metre, grid = 20 } = view
  const cell = cellToUv(s.cell, grid)
  const size = ABILITY_SIZES[s.ability] ?? { how: 'thrown' }
  const deg = s.aim?.bearing
  const still = { id, side: s.side, ...cell }
  if (deg === undefined || deg === null || size.how === 'map') return still
  const stand = floor ? standPoint(floor, cell, 1 / grid, deg, 10 * metre) : cell
  const { u, v } = stand
  const mine = { ...still, u, v }
  const free = (metres: number) =>
    floor ? sightLength(floor, u, v, deg, metres * metre) : metres * metre
  if (size.how === 'path') {
    const length = size.pierces ? size.length! * metre : free(size.length!)
    return {
      ...mine,
      core: strip(u, v, deg, [length, Math.max(1, size.width!) * metre]),
      end: at(u, v, deg, length),
    }
  }
  if (size.how === 'placed') {
    // looking down, the floor comes before the wall
    const pitch = s.aim!.pitch ?? 0
    const down = pitch < 0 ? EYES / Math.tan((-pitch * Math.PI) / 180) : Infinity
    const r = free(Math.min(size.max!, down))
    const end = at(u, v, deg, r)
    return {
      ...mine,
      area: fan({ u, v, deg, spread: THROW }, r, r, floor).area,
      core: size.width
        ? strip(end.x / 100, end.y / 100, deg + 90, [(size.width * metre) / 2, metre]) +
          strip(end.x / 100, end.y / 100, deg - 90, [(size.width * metre) / 2, metre])
        : undefined,
      end,
      radius: size.radius && 100 * size.radius * metre,
    }
  }
  const r = free(FAR)
  return {
    ...mine,
    area: fan({ u, v, deg, spread: THROW }, r, r, floor).area,
    end: at(u, v, deg, r),
    radius: size.radius && 100 * size.radius * metre,
    guess: true,
  }
}
