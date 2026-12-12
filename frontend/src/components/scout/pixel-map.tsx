import { useEffect, useRef } from 'react'

const CELL = 8
const GAP = 0.55
const INK = 0.05
const FPS = 30
const DRIFT = 0.0006
const RISE = { area: 350000, size: [120, 260], height: [3, 5], life: [7000, 9000] }
const LIT = { reach: 180, wobble: [0.04, 0.02], line: 0.45, fill: 0.16, back: 0.002, fade: 200, step: 12, round: 4, min: 0.2, grow: 1500, oval: [0.6, 1], coast: 0.25, home: 0.15, slip: 0.5, settle: 30, glide: 300, lead: 0.06, slow: 0.5, fast: 700, shrink: 800 }

type Rise = { x0: number; y0: number; kw: number; kh: number; k: Float32Array; born: number; life: number; height: number }

const between = ([a, b]: number[]) => a + Math.random() * (b - a)

const rgb = (ctx: CanvasRenderingContext2D, colour: string) => {
  ctx.fillStyle = colour
  const hex = ctx.fillStyle.slice(1)
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

export function PixelMap() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let w = 0
    let h = 0
    let img: ImageData
    let dpr = 1
    let fixed = new Float32Array(0)
    let field = new Float32Array(0)
    let heat = new Float32Array(0)
    let cols = new Float32Array(0)
    let rows = new Float32Array(0)
    let rises: Rise[] = []
    let ink = [0, 0, 0]
    let red = [0, 0, 0]
    let light = false
    let frame = 0
    let last = 0
    let t = 0
    const pointer = { x: -1e4, y: -1e4, lx: -1e4, ly: -1e4, on: false, size: LIT.min, bx: 0, by: 0, px: 0, py: 0, cx: 0, cy: 0, vx: 0, vy: 0, ox: 0, oy: 0, cos: 1, sin: 0, oval: 1 }

    const layout = () => {
      dpr = devicePixelRatio || 1
      cv.width = Math.round(innerWidth * dpr)
      cv.height = Math.round(innerHeight * dpr)
      w = Math.ceil(innerWidth / CELL) + 1
      h = Math.ceil(innerHeight / CELL) + 1
      img = ctx.createImageData(cv.width, cv.height)
      fixed = new Float32Array(w * h)
      field = new Float32Array(w * h)
      heat = new Float32Array(w * h).fill(-1)
      cols = new Float32Array(w)
      rows = new Float32Array(h)
      for (let x = 0; x < w; x++) cols[x] = Math.sin(x * CELL * 0.011)
      for (let y = 0; y < h; y++) rows[y] = Math.sin(y * CELL * 0.014)
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const px = x * CELL
          const py = y * CELL
          fixed[y * w + x] = Math.sin((px + py) * 0.007 + 1.3) + 0.8 * Math.sin(Math.hypot(px - 900, py - 300) * 0.012)
        }
      }
      const now = performance.now()
      rises = Array.from({ length: Math.max(2, Math.round((innerWidth * innerHeight) / RISE.area)) }, () => rise(now, Math.random()))
      const css = getComputedStyle(cv)
      ink = rgb(ctx, css.getPropertyValue('--foreground').trim())
      red = rgb(ctx, css.getPropertyValue('--brand').trim())
      light = document.documentElement.dataset.theme === 'light'
    }

    const wave = (now: number) => {
      const a = 0.55 + 0.45 * Math.cos(t * 0.5)
      const b = 0.55 + 0.45 * Math.cos(t * 0.37 + 1.1)
      const c = 0.6 + 0.4 * Math.cos(t * 0.26 + 2)
      for (let y = 0, i = 0; y < h; y++) {
        for (let x = 0; x < w; x++, i++) field[i] = a * cols[x] + b * rows[y] + c * fixed[i]
      }
      for (let n = 0; n < rises.length; n++) {
        let r = rises[n]
        const age = now - r.born
        if (age >= r.life) r = rises[n] = rise(now, 0)
        const lift = r.height * Math.sin((Math.PI * Math.max(0, now - r.born)) / r.life)
        const ky0 = Math.max(0, -r.y0)
        const ky1 = Math.min(r.kh, h - r.y0)
        const kx0 = Math.max(0, -r.x0)
        const kx1 = Math.min(r.kw, w - r.x0)
        for (let ky = ky0; ky < ky1; ky++) {
          const row = (r.y0 + ky) * w + r.x0
          for (let kx = kx0; kx < kx1; kx++) field[row + kx] += lift * r.k[ky * r.kw + kx]
        }
      }
    }

    function rise(now: number, into: number): Rise {
      const size = between(RISE.size)
      const life = between(RISE.life)
      const x0 = Math.floor((Math.random() * innerWidth - 2 * size) / CELL)
      const y0 = Math.floor((Math.random() * innerHeight - 2 * size) / CELL)
      const kw = Math.ceil((4 * size) / CELL)
      const k = new Float32Array(kw * kw)
      for (let ky = 0; ky < kw; ky++) {
        for (let kx = 0; kx < kw; kx++) k[ky * kw + kx] = Math.max(0, 1 - ((Math.hypot(kx - kw / 2, ky - kw / 2) * CELL) / (2 * size)) ** 2) ** 3
      }
      return { x0, y0, kw, kh: kw, k, born: now - into * life, life, height: between(RISE.height) * (Math.random() < 0.5 ? -1 : 1) }
    }

    const stamp = (cx: number, cy: number) => {
      const reach = LIT.reach * pointer.size
      const r = reach * (1 + LIT.wobble[0] + LIT.wobble[1])
      const phase = performance.now() / 900
      const x0 = Math.max(0, Math.floor((cx - r) / CELL))
      const x1 = Math.min(w - 1, Math.ceil((cx + r) / CELL))
      const y0 = Math.max(0, Math.floor((cy - r) / CELL))
      const y1 = Math.min(h - 1, Math.ceil((cy + r) / CELL))
      for (let y = y0; y <= y1; y++) {
        const dy = y * CELL - cy
        for (let x = x0; x <= x1; x++) {
          const dx = x * CELL - cx
          const along = dx * pointer.cos + dy * pointer.sin
          const across = (dy * pointer.cos - dx * pointer.sin) / pointer.oval
          const d = Math.sqrt(along * along + across * across)
          if (d >= r) continue
          const a = Math.atan2(across, along)
          const edge = reach * (1 + LIT.wobble[0] * Math.sin(3 * a + phase) + LIT.wobble[1] * Math.sin(5 * a - phase * 1.3))
          const v = 1 - (d / edge) ** LIT.round
          const i = y * w + x
          if (v > heat[i]) heat[i] = v
        }
      }
    }

    const trail = () => {
      const steps = Math.max(1, Math.ceil(Math.hypot(pointer.bx - pointer.lx, pointer.by - pointer.ly) / LIT.step))
      const from = pointer.lx < -1e3 ? { x: pointer.bx, y: pointer.by } : { x: pointer.lx, y: pointer.ly }
      for (let k = 1; k <= steps; k++) stamp(from.x + ((pointer.bx - from.x) * k) / steps, from.y + ((pointer.by - from.y) * k) / steps)
      pointer.lx = pointer.bx
      pointer.ly = pointer.by
    }

    const fill = (boost: number) => {
      let x0 = w
      let x1 = -1
      let y0 = h
      let y1 = -1
      for (let y = 0, i = 0; y < h; y++) {
        for (let x = 0; x < w; x++, i++) {
          if (heat[i] <= 0) continue
          if (x < x0) x0 = x
          if (x > x1) x1 = x
          if (y < y0) y0 = y
          if (y > y1) y1 = y
        }
      }
      if (x1 < 0) return
      x0 = Math.max(0, x0 - 1)
      y0 = Math.max(0, y0 - 1)
      x1 = Math.min(w - 2, x1)
      y1 = Math.min(h - 2, y1)
      const W = cv.width
      const H = cv.height
      const X0 = Math.floor(x0 * CELL * dpr)
      const X1 = Math.min(W, Math.ceil((x1 + 1) * CELL * dpr))
      const Y0 = Math.floor(y0 * CELL * dpr)
      const Y1 = Math.min(H, Math.ceil((y1 + 1) * CELL * dpr))
      if (X1 <= X0 || Y1 <= Y0) return
      const data = img.data
      for (let py = Y0; py < Y1; py++) data.fill(0, (py * W + X0) * 4, (py * W + X1) * 4)
      const front = [red[0], red[1], red[2], 255 * Math.min(1, LIT.fill * boost)]
      const back = [ink[0], ink[1], ink[2], 255 * Math.min(1, LIT.back * boost)]
      const step = CELL * dpr
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const i = y * w + x
          const h00 = heat[i]
          const h10 = heat[i + 1]
          const h01 = heat[i + w]
          const h11 = heat[i + w + 1]
          if (h00 <= 0 && h10 <= 0 && h01 <= 0 && h11 <= 0) continue
          const f00 = field[i] * GAP
          const f10 = field[i + 1] * GAP
          const f01 = field[i + w] * GAP
          const f11 = field[i + w + 1] * GAP
          const pyEnd = Math.min(Y1, Math.ceil((y + 1) * step))
          const pxEnd = Math.min(X1, Math.ceil((x + 1) * step))
          for (let py = Math.ceil(y * step); py < pyEnd; py++) {
            const fy = py / step - y
            for (let px = Math.ceil(x * step); px < pxEnd; px++) {
              const fx = px / step - x
              const near = (h00 * (1 - fx) + h10 * fx) * (1 - fy) + (h01 * (1 - fx) + h11 * fx) * fy
              if (near <= 0) continue
              const v = (f00 * (1 - fx) + f10 * fx) * (1 - fy) + (f01 * (1 - fx) + f11 * fx) * fy
              const c = Math.floor(v) % 2 === 0 ? front : back
              const o = (py * W + px) * 4
              data[o] = c[0]
              data[o + 1] = c[1]
              data[o + 2] = c[2]
              data[o + 3] = c[3]
            }
          }
        }
      }
      ctx.putImageData(img, 0, 0, X0, Y0, X1 - X0, Y1 - Y0)
    }

    const lines = (boost: number) => {
      const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D()]
      const pts: number[] = []
      for (let y = 0; y < h - 1; y++) {
        for (let x = 0; x < w - 1; x++) {
          const i = y * w + x
          const tl = field[i] * GAP
          const tr = field[i + 1] * GAP
          const bl = field[i + w] * GAP
          const br = field[i + w + 1] * GAP
          const lo = Math.min(tl, tr, bl, br)
          const hi = Math.max(tl, tr, bl, br)
          if (Math.floor(lo) === Math.floor(hi)) continue
          const near = Math.max(0, (heat[i] + heat[i + 1] + heat[i + w] + heat[i + w + 1]) / 4)
          const path = paths[near > 0.05 ? 1 + Math.min(3, Math.floor(near * 4)) : 0]
          const X = x * CELL
          const Y = y * CELL
          for (let k = Math.floor(lo) + 1; k <= hi; k++) {
            pts.length = 0
            if (tl < k !== tr < k) pts.push(X + ((k - tl) / (tr - tl)) * CELL, Y)
            if (tr < k !== br < k) pts.push(X + CELL, Y + ((k - tr) / (br - tr)) * CELL)
            if (bl < k !== br < k) pts.push(X + ((k - bl) / (br - bl)) * CELL, Y + CELL)
            if (tl < k !== bl < k) pts.push(X, Y + ((k - tl) / (bl - tl)) * CELL)
            if (pts.length === 4) {
              path.moveTo(pts[0], pts[1])
              path.lineTo(pts[2], pts[3])
            } else if (pts.length === 8) {
              const cut = (tl + tr + bl + br) / 4 < k === tl < k
              path.moveTo(pts[0], pts[1])
              path.lineTo(cut ? pts[2] : pts[6], cut ? pts[3] : pts[7])
              path.moveTo(pts[4], pts[5])
              path.lineTo(cut ? pts[6] : pts[2], cut ? pts[7] : pts[3])
            }
          }
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.lineWidth = 2
      paths.forEach((path, n) => {
        const [c, a] = n === 0 ? [ink, INK] : [red, INK + ((n - 0.5) / 4) * LIT.line]
        ctx.strokeStyle = `rgb(${c[0]} ${c[1]} ${c[2]} / ${Math.min(1, a * boost)})`
        ctx.stroke(path)
      })
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    }

    const paint = (dt: number) => {
      const boost = light ? 1.3 : 1
      ctx.clearRect(0, 0, cv.width, cv.height)
      fill(boost)
      lines(boost)
      const cool = dt / LIT.fade
      for (let i = 0; i < heat.length; i++) if (heat[i] > -1) heat[i] = Math.max(-1, heat[i] - cool)
    }

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (document.hidden || now - last < 1000 / FPS) return
      const dt = Math.min(now - last, 100)
      t += dt * DRIFT
      last = now
      wave(now)
      if (pointer.on) glide(dt / 1000)
      paint(dt)
    }
    const glide = (s: number) => {
      const p = pointer
      p.cx += ((p.x - p.px) / s - p.cx) * 0.5
      p.cy += ((p.y - p.py) / s - p.cy) * 0.5
      p.px = p.x
      p.py = p.y
      if (Math.hypot(p.cx, p.cy) >= Math.hypot(p.vx, p.vy)) {
        p.vx = p.cx
        p.vy = p.cy
      } else {
        const keep = Math.exp(-s / ((LIT.coast * (p.size - LIT.min)) / (1 - LIT.min)))
        p.vx = p.cx + (p.vx - p.cx) * keep
        p.vy = p.cy + (p.vy - p.cy) * keep
      }
      const home = Math.exp(-s / LIT.home)
      p.ox = (p.ox + (p.vx - p.cx) * s) * home
      p.oy = (p.oy + (p.vy - p.cy) * s) * home
      const room = LIT.reach * p.size * LIT.slip
      const off = Math.hypot(p.ox, p.oy)
      if (off > room) {
        p.ox *= room / off
        p.oy *= room / off
      }
      const ahead = Math.min(LIT.lead, room / Math.max(1, Math.hypot(p.cx, p.cy)))
      p.bx = p.x + p.ox + p.cx * ahead
      p.by = p.y + p.oy + p.cy * ahead
      if (Math.hypot(p.cx, p.cy) > LIT.settle || Math.hypot(p.vx - p.cx, p.vy - p.cy) > LIT.glide) {
        const target = LIT.slow + (1 - LIT.slow) * Math.min(1, Math.hypot(p.vx, p.vy) / LIT.fast)
        p.size += Math.max((-s * 1000) / LIT.shrink, Math.min((s * 1000) / LIT.grow, target - p.size))
        trail()
        return
      }
      const tilt = Math.random() * Math.PI
      p.size = LIT.min
      p.cos = Math.cos(tilt)
      p.sin = Math.sin(tilt)
      p.oval = between(LIT.oval)
    }
    const start = () => {
      cancelAnimationFrame(frame)
      pointer.on = false
      heat.fill(-1)
      wave(performance.now())
      if (still.matches) paint(0)
      else {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || still.matches) return
      pointer.x = e.clientX
      pointer.y = e.clientY
      if (!pointer.on) Object.assign(pointer, { bx: pointer.x, by: pointer.y, px: pointer.x, py: pointer.y, cx: 0, cy: 0, vx: 0, vy: 0, ox: 0, oy: 0, lx: -1e4, ly: -1e4, on: true })
    }
    const leave = () => {
      pointer.on = false
    }
    const redraw = () => {
      layout()
      wave(performance.now())
      if (still.matches) paint(0)
    }

    layout()
    start()
    const theme = new MutationObserver(redraw)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    addEventListener('resize', redraw)
    addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', leave)
    still.addEventListener('change', start)
    return () => {
      cancelAnimationFrame(frame)
      theme.disconnect()
      removeEventListener('resize', redraw)
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leave)
      still.removeEventListener('change', start)
    }
  }, [])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 size-full print:hidden" />
}
