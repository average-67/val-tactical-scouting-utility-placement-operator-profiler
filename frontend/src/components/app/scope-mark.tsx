import { useEffect, useRef } from 'react'

// 32x32 pixel scope: 'o' ring and ticks (accent), '#' outer stripe (ink), 'r' inner stripe (accent)
const GRID = [
  '...............oo...............',
  '...........ooo.oo.ooo...........',
  '.........ooooo.oo.ooooo.........',
  '.......ooooo...oo...ooooo.......',
  '......oooo............oooo......',
  '.....ooo................ooo.....',
  '....ooo..................ooo....',
  '...ooo....................ooo...',
  '...oo..##.rr........rr.##..oo...',
  '..ooo..##.rr........rr.##..ooo..',
  '..oo....##.rr......rr.##....oo..',
  '.ooo....##.rr......rr.##....ooo.',
  '.oo......##.rr....rr.##......oo.',
  '.oo......##.rr....rr.##......oo.',
  '..........##.rr..rr.##..........',
  'oooo......##.rr..rr.##......oooo',
  'oooo.......##.rrrr.##.......oooo',
  '...........##.rrrr.##...........',
  '.oo.........##.rr.##.........oo.',
  '.oo.........##....##.........oo.',
  '.ooo.........##..##.........ooo.',
  '..oo.........##..##.........oo..',
  '..ooo.........####.........ooo..',
  '...oo.........####.........oo...',
  '...ooo.........##.........ooo...',
  '....ooo..................ooo....',
  '.....ooo................ooo.....',
  '......oooo............oooo......',
  '.......ooooo...oo...ooooo.......',
  '.........ooooo.oo.ooooo.........',
  '...........ooo.oo.ooo...........',
  '...............oo...............',
]

function runs(ch: string) {
  let d = ''
  GRID.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== ch) continue
      const s = x
      while (row[x + 1] === ch) x++
      d += `M${s} ${y}h${x - s + 1}v1h${s - x - 1}z`
    }
  })
  return d
}

const INK = runs('#')
const ACCENT = runs('o') + runs('r')
const TURN = 3200
// what the radar finds: the main target in the notch, contacts of both sides around it
const BLIPS = [
  { x: 15, y: 10, s: 2, side: '--brand', rest: 1 },
  { x: 5, y: 13, s: 2, side: '--side-2', rest: 0.8 },
  { x: 21, y: 6, s: 1, side: '--side-2', rest: 0.6 },
  { x: 24, y: 19, s: 1, side: '--brand', rest: 0.6 },
  { x: 9, y: 23, s: 1, side: '--brand', rest: 0.6 },
].map((b) => ({ ...b, a: Math.atan2(b.y + b.s / 2 - 16, b.x + b.s / 2 - 16) }))
// empty cells inside the ring, where the sweep shows
const FIELD = GRID.flatMap((row, y) =>
  [...row].flatMap((ch, x) =>
    ch === '.' && Math.hypot(x - 15.5, y - 15.5) < 12.4
      ? [{ x, y, a: Math.atan2(y - 15.5, x - 15.5) }]
      : [],
  ),
)

// angle from the beam back along the trail, 0..2π
const behind = (a: number, beam: number) => {
  const d = (beam - a) % (Math.PI * 2)
  return d < 0 ? d + Math.PI * 2 : d
}

type ScopeMarkProps = { size?: number; live?: boolean; className?: string }

export function ScopeMark({ size = 40, live = false, className }: ScopeMarkProps) {
  const sweep = useRef<HTMLCanvasElement>(null)
  const blips = useRef<SVGGElement>(null)

  useEffect(() => {
    const cv = sweep.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx || !live || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const px = cv.width / 32
    const t0 = performance.now()
    let frame = 0
    const draw = (now: number) => {
      const beam = (((now - t0) % TURN) / TURN) * Math.PI * 2
      ctx.clearRect(0, 0, cv.width, cv.height)
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--brand')
      for (const c of FIELD) {
        const trail = behind(c.a, beam) / 1.1
        if (trail > 1) continue
        ctx.globalAlpha = 0.4 * (1 - trail)
        ctx.fillRect(c.x * px, c.y * px, px, px)
      }
      // a contact flares when the beam passes and fades over the rest of the turn
      blips.current?.childNodes.forEach((n, i) => {
        const fade = 1 - behind(BLIPS[i].a, beam) / (Math.PI * 2)
        ;(n as SVGRectElement).setAttribute('opacity', String(0.15 + 0.85 * fade ** 2))
      })
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      ctx.clearRect(0, 0, cv.width, cv.height)
      blips.current?.childNodes.forEach((n, i) =>
        (n as SVGRectElement).setAttribute('opacity', String(BLIPS[i].rest)),
      )
    }
  }, [live])

  return (
    <span
      className={`relative inline-block shrink-0 ${className ?? ''}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 32 32" width={size} height={size} shapeRendering="crispEdges" aria-hidden>
        <path d={ACCENT} fill="var(--brand)" />
        <path d={INK} fill="currentColor" />
        <g ref={blips}>
          {BLIPS.map((b) => (
            <rect
              key={`${b.x}-${b.y}`}
              x={b.x}
              y={b.y}
              width={b.s}
              height={b.s}
              fill={`var(${b.side})`}
              opacity={b.rest}
            />
          ))}
        </g>
      </svg>
      <canvas
        ref={sweep}
        width={size * 2}
        height={size * 2}
        aria-hidden
        className="pointer-events-none absolute inset-0 size-full [image-rendering:pixelated]"
      />
    </span>
  )
}
