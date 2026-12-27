/** Loose snow in front of the page: bits that were knocked off, new flakes on their way down, and snowballs. */
type Bit = { x: number; y: number; vx: number; vy: number; size: number; life: number }
type Ball = { x: number; y: number; vx: number; vy: number }
/** `at` is where it will lie, now: the page may scroll while it falls. `above` is how far it still has to go. */
type Flake = {
  at: () => { x: number; y: number } | undefined
  above: number
  speed: number
  sway: number
  land: () => void
}
type Target = { box: () => DOMRect | undefined; hit: () => void }

const GRAVITY = 900
const FASTEST = 1500
const REACH = 8 // px around a target that still count as a hit

export const loose = {
  bits: [] as Bit[],
  falling: [] as Flake[],
  flying: [] as Ball[],
  held: undefined as Ball | undefined,
}
const targets = new Set<Target>()
let wake = () => {}

export const onWake = (run: () => void) => {
  wake = run
  return () => {
    wake = () => {}
    loose.bits = []
    loose.falling = []
    loose.flying = []
    loose.held = undefined
  }
}

export const addTarget = (target: Target) => {
  targets.add(target)
  return () => void targets.delete(target)
}

const spread = (by: number) => (Math.random() - 0.5) * 2 * by

export function toss(x: number, y: number, count: number, push = 0) {
  for (let i = 0; i < count; i++)
    loose.bits.push({
      x: x + spread(6),
      y: y + spread(4),
      vx: push + spread(70),
      vy: -60 - Math.random() * 120,
      size: 3 + Math.floor(Math.random() * 2) * 3,
      life: 0.7 + Math.random() * 0.5,
    })
  wake()
}

/** One new flake from the sky, at most `high` px over the place where it lands. */
export function fall(at: Flake['at'], high: number, land: () => void) {
  const y = at()?.y ?? 0
  loose.falling.push({
    at,
    above: Math.min(high * (0.6 + Math.random() * 0.4), Math.max(y, 0) + 6),
    speed: 70 + Math.random() * 60,
    sway: Math.random() * 6.28,
    land,
  })
  wake()
}

export function hold(x: number, y: number) {
  loose.held = { x, y, vx: 0, vy: 0 }
  wake()
}

/** The hand moved: the ball follows it and remembers its speed. */
export function carry(x: number, y: number, seconds: number) {
  const ball = loose.held
  if (!ball) return
  const t = Math.max(seconds, 0.004)
  ball.vx = ball.vx * 0.6 + ((x - ball.x) / t) * 0.4
  ball.vy = ball.vy * 0.6 + ((y - ball.y) / t) * 0.4
  ball.x = x
  ball.y = y
}

export function release() {
  const ball = loose.held
  if (!ball) return
  loose.held = undefined
  const speed = Math.hypot(ball.vx, ball.vy)
  const slow = speed > FASTEST ? FASTEST / speed : 1
  loose.flying.push({ ...ball, vx: ball.vx * slow, vy: ball.vy * slow })
  wake()
}

const hitBy = (ball: Ball) =>
  [...targets].find((t) => {
    const b = t.box()
    if (!b?.width) return false
    return (
      ball.x > b.left - REACH &&
      ball.x < b.right + REACH &&
      ball.y > b.top - REACH &&
      ball.y < b.bottom + REACH
    )
  })

/** Move everything on by `dt` seconds in a page of this size; true while something still moves. */
export function step(dt: number, width: number, height: number): boolean {
  for (const b of [...loose.bits, ...loose.flying]) {
    b.vy += GRAVITY * dt
    b.x += b.vx * dt
    b.y += b.vy * dt
  }
  for (const b of loose.bits) b.life -= dt
  loose.bits = loose.bits.filter((b) => b.life > 0)
  const landed = loose.falling.filter((f) => (f.above -= f.speed * dt) <= 0)
  loose.falling = loose.falling.filter((f) => f.above > 0)
  for (const f of landed) f.land()
  loose.flying = loose.flying.filter((ball) => {
    const target = hitBy(ball)
    const down = ball.y > height - 6 || ball.x < 0 || ball.x > width
    if (!target && !down) return true
    toss(ball.x, Math.min(ball.y, height - 6), 12, ball.vx * 0.15)
    target?.hit()
    return false
  })
  return !!(loose.bits.length || loose.falling.length || loose.flying.length || loose.held)
}
