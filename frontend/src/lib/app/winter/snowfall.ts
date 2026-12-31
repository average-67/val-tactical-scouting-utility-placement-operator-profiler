type Flake = {
  x: number
  y: number
  near: number
  size: number
  a: number
  sway: number
  px: number
  py: number
}
export type Sky = { width: number; height: number; flakes: Flake[] }
export type Weather = {
  t: number
  dt: number
  pace: number
  hand?: { x: number; y: number; vx: number; vy: number }
}

const HAND = 150

const flake = (width: number, y: number): Flake => {
  const near = Math.random() ** 1.5
  return {
    x: Math.random() * width,
    y,
    near,
    size: 2 + Math.round(near * 2),
    a: 0.25 + near * 0.45,
    sway: Math.random() * 6.28,
    px: 0,
    py: 0,
  }
}

export function sky(width: number, height: number, room: number): Sky {
  const flakes = Array.from({ length: Math.round((width * height) / room) }, () =>
    flake(width, Math.random() * height),
  )
  return { width, height, flakes }
}

function windAt(t: number) {
  const gust = Math.max(0, Math.sin(t / 7000)) ** 10 * Math.sign(Math.sin(t / 14000)) * 24
  return Math.sin(t / 9000) * 3 + Math.sin(t / 3700) * 2 + gust
}

function drift(f: Flake, { t, dt, pace, hand }: Weather) {
  const fall = (6 + f.near * 20) * (1 + 0.3 * Math.sin(t / 2300 + f.sway * 2)) * pace
  if (hand) {
    const close = 1 - Math.hypot(f.x - hand.x, f.y - hand.y) / HAND
    if (close > 0) {
      f.px += hand.vx * close * dt * 2.4
      f.py += hand.vy * close * dt * 2.4
    }
  }
  const calm = Math.exp(-1.5 * dt)
  f.px *= calm
  f.py *= calm
  const sway = (windAt(t) + Math.sin(t / 2600 + f.sway) * 5) * (0.4 + f.near) * pace
  f.x += (sway + f.px) * dt
  f.y += (fall + f.py) * dt
}

export function snowOn(s: Sky, w: Weather) {
  s.flakes = s.flakes.map((f) => {
    drift(f, w)
    return f.y < s.height ? f : flake(s.width, -4)
  })
}
