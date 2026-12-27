import { aim, type Ledge, type Place, touch } from './snow-land'

/** One sky of slowly falling snow, in px of its canvas. It snows harder while the drifts under it miss snow. */
type Flake = {
  x: number
  y: number
  /** 0 far to 1 near: a near flake is bigger, brighter and faster */
  near: number
  size: number
  a: number
  sway: number
  /** speed the hand gave it */
  px: number
  py: number
  /** speed at which the wind takes it to its goal */
  pull: number
  goal?: { ledge: Ledge; at: number }
  /** 1 while it falls, then down to 0 after it landed */
  life: number
  /** only here while snow is missing */
  extra: boolean
}
export type Sky = {
  width: number
  height: number
  usual: number
  flakes: Flake[]
  /** how much snow is missing, 0 to 1, slowly followed */
  need: number
  wait: number
}
/** The time in ms, the seconds since the last step, where the canvas is in the window, how fast it snows, and the hand in canvas px. */
export type Weather = {
  t: number
  dt: number
  left: number
  top: number
  pace: number
  hand?: { x: number; y: number; vx: number; vy: number }
}

const MUCH = 90 // cells that count as much missing snow
const MORE = 1.2 // flakes added then, as a part of the usual ones
const EVERY = 0.11 // s between two added flakes
const CALLED = 0.8 // part of the new flakes that go where snow is missing
const TURNS = 0.5 // chance per second that a flake in the air turns to such a place
const LONGEST = 13 // s a flake with a goal may take
const FASTEST = 62 // px per second
const MELT = 0.8 // s a flake takes to sink into the snow it landed on
const HAND = 150 // px around the pointer where the air moves with it

const flake = (width: number, y: number, extra = false): Flake => {
  const near = Math.random() ** 1.5
  return {
    x: Math.random() * width,
    y,
    near,
    size: 2 + Math.round(near * 3),
    a: 0.25 + near * 0.45,
    sway: Math.random() * 6.28,
    px: 0,
    py: 0,
    pull: 0,
    life: 1,
    extra,
  }
}

export function sky(width: number, height: number, room: number): Sky {
  const usual = Math.round((width * height) / room)
  const flakes = Array.from({ length: usual }, () => flake(width, Math.random() * height))
  return { width, height, usual, flakes, need: 0, wait: 0 }
}

/** The wind breathes, and now and then a long soft gust goes through. */
function windAt(t: number) {
  const gust = Math.max(0, Math.sin(t / 7000)) ** 10 * Math.sign(Math.sin(t / 14000)) * 24
  return Math.sin(t / 9000) * 3 + Math.sin(t / 3700) * 2 + gust
}

/** A flake from the top, most often over a spot that misses snow. */
function fresh(s: Sky, places: Place[], w: Weather, extra: boolean): Flake {
  const f = flake(s.width, 0, extra)
  f.y = -f.size
  f.goal = Math.random() < CALLED ? aim(places) : undefined
  const over = f.goal && places.find((p) => p.ledge === f.goal?.ledge)
  if (f.goal && over) f.x = over.box.left + f.goal.at - w.left + (Math.random() - 0.5) * 60
  return f
}

/** An air current turns a flake to a spot below it, when the way there is not too flat. */
function turn(f: Flake, places: Place[], w: Weather) {
  const goal = aim(places)
  const box = goal && places.find((p) => p.ledge === goal.ledge)?.box
  if (!goal || !box) return
  const down = box.top - w.top - f.y
  if (down > 30 && Math.abs(box.left + goal.at - w.left - f.x) < down * 0.6) f.goal = goal
}

/** One step of a flake: it sinks, sways, follows its goal, and gives way to the hand. */
function drift(f: Flake, places: Place[], w: Weather) {
  const { t, dt } = w
  let fall = (6 + f.near * 20) * (1 + 0.3 * Math.sin(t / 2300 + f.sway * 2)) * w.pace
  const box = f.goal && places.find((p) => p.ledge === f.goal?.ledge)?.box
  let want = 0
  if (f.goal && box && box.top - w.top > f.y - 12) {
    const down = Math.max(1, box.top - w.top - f.y)
    fall = Math.min(FASTEST, Math.max(fall * 1.5, box.top / LONGEST))
    want = Math.max(-34, Math.min(34, ((box.left + f.goal.at - w.left - f.x) * fall) / down))
  } else f.goal = undefined
  f.pull += (want - f.pull) * Math.min(1, dt * 1.6)
  if (w.hand) {
    const close = 1 - Math.hypot(f.x - w.hand.x, f.y - w.hand.y) / HAND
    if (close > 0) {
      f.px += w.hand.vx * close * dt * 2.4
      f.py += w.hand.vy * close * dt * 2.4
    }
  }
  const calm = Math.exp(-1.5 * dt)
  f.px *= calm
  f.py *= calm
  const sway = (windAt(t) + Math.sin(t / 2600 + f.sway) * 5) * (0.4 + f.near) * w.pace
  f.x += (sway * (f.goal ? 0.4 : 1) + f.pull + f.px) * dt
  f.y += (fall + f.py) * dt
}

/** Move the sky on by one step. */
export function snowOn(s: Sky, places: Place[], w: Weather) {
  const { dt } = w
  const missing = places.reduce((n, p) => n + p.ledge.missing(), 0)
  s.need += (Math.min(1, missing / MUCH) - s.need) * Math.min(1, dt * 1.5)
  const most = Math.round(s.need * s.usual * MORE)
  let extra = s.flakes.reduce((n, f) => n + Number(f.extra), 0)
  s.wait -= dt
  if (missing && extra < most && s.wait <= 0) {
    s.flakes.push(fresh(s, places, w, true))
    extra++
    s.wait = EVERY
  }
  s.flakes = s.flakes.flatMap((f) => {
    if (f.life < 1) f.life -= dt / MELT
    else {
      const before = f.y
      if (missing && !f.goal && Math.random() < TURNS * dt) turn(f, places, w)
      drift(f, places, w)
      const lies = touch(places, f.x + w.left, before + f.size + w.top, f.y + f.size + w.top)
      if (lies) {
        f.y = lies.y - w.top - f.size
        f.life -= 0.01
        lies.land(f.size)
      }
    }
    if (f.life > 0 && f.y < s.height) return [f]
    if (!f.extra) return [fresh(s, places, w, false)]
    if (extra > most) {
      extra--
      return []
    }
    return [fresh(s, places, w, true)]
  })
}
