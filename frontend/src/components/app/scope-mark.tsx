import { stillMotion } from '@/lib/app/motion'
import { useEffect, useRef, useState } from 'react'
import { useAccess } from '@/lib/app/theme'
import { APP } from '@/lib/game/app'

// 'o' thin ring, '#' outer stripe (ink), 'r' inner stripe (accent)
const GRID = [
  '................................',
  '...........oo......oo...........',
  '.........oooo......oooo.........',
  '.......ooo............ooo.......',
  '......oo................oo......',
  '.....oo..................oo.....',
  '....oo....................oo....',
  '...oo......................oo...',
  '...o...##.rr........rr.##...o...',
  '..oo...##.rr........rr.##...oo..',
  '..o.....##.rr......rr.##.....o..',
  '.oo.....##.rr......rr.##.....oo.',
  '.oo......##.rr....rr.##......oo.',
  '.........##.rr....rr.##.........',
  '..........##.rr..rr.##..........',
  '..........##.rr..rr.##..........',
  '...........##.rrrr.##...........',
  '...........##.rrrr.##...........',
  '............##.rr.##............',
  '.oo.........##....##.........oo.',
  '.oo..........##..##..........oo.',
  '..o..........##..##..........o..',
  '..oo..........####..........oo..',
  '...o..........####..........o...',
  '...oo..........##..........oo...',
  '....oo....................oo....',
  '.....oo..................oo.....',
  '......oo................oo......',
  '.......ooo............ooo.......',
  '.........oooo......oooo.........',
  '...........oo......oo...........',
  '................................',
]

const L_STRIPES: [string, number, number, number, number][] = [
  ['#', 8, 7, 9, 23],
  ['#', 8, 22, 24, 23],
  ['r', 11, 7, 12, 20],
  ['r', 11, 19, 24, 20],
]
const L_GRID = GRID.map((row, y) =>
  [...row]
    .map((ch, x) => {
      const hit = L_STRIPES.find(([, x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1)
      return hit ? hit[0] : ch === 'o' ? 'o' : '.'
    })
    .join(''),
)

function runs(grid: string[], ch: string) {
  let d = ''
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== ch) continue
      const s = x
      while (row[x + 1] === ch) x++
      d += `M${s} ${y}h${x - s + 1}v1h${s - x - 1}z`
    }
  })
  return d
}

function scale2x(grid: string[]) {
  const at = (x: number, y: number) => grid[y]?.[x] ?? '.'
  return grid.flatMap((row, y) => {
    const top: string[] = []
    const bottom: string[] = []
    for (let x = 0; x < row.length; x++) {
      const [p, a, b, c, d] = [at(x, y), at(x, y - 1), at(x + 1, y), at(x - 1, y), at(x, y + 1)]
      top.push(c === a && c !== d && a !== b ? a : p, a === b && a !== c && b !== d ? b : p)
      bottom.push(d === c && d !== b && c !== a ? c : p, b === d && b !== a && d !== c ? d : p)
    }
    return [top.join(''), bottom.join('')]
  })
}

const N = 64

type Dot = { x: number; y: number; s: number; colour: string }

function mark(small: string[], accent: string, dots: Dot[]) {
  const grid = scale2x(small)
  const mid = N / 2 - 0.5
  return {
    accent,
    ink: runs(grid, '#'),
    lit: runs(grid, 'o') + runs(grid, 'r'),
    blips: dots.map((dot) => {
      const [x, y, s] = [dot.x * 2, dot.y * 2, dot.s * 2]
      return {
        x,
        y,
        s,
        colour: dot.colour,
        rest: 1,
        a: Math.atan2(y + s / 2 - N / 2, x + s / 2 - N / 2),
      }
    }),
    field: grid.flatMap((row, y) =>
      [...row].flatMap((ch, x) =>
        ch === '.' && Math.hypot(x - mid, y - mid) < 24.8
          ? [{ x, y, a: Math.atan2(y - mid, x - mid) }]
          : [],
      ),
    ),
  }
}

const MARKS = {
  v: mark(GRID, '--brand', [{ x: 15, y: 10, s: 2, colour: '--brand' }]),
  l: mark(L_GRID, '--brand', [
    { x: 19, y: 11, s: 2, colour: '--brand' },
    { x: 24, y: 6, s: 1, colour: '--gold' },
    { x: 22, y: 16, s: 2, colour: '--gold' },
    { x: 5, y: 20, s: 1, colour: '--brand' },
    { x: 16, y: 26, s: 1, colour: '--brand' },
  ]),
}
const TURN = 3200

// angle from the beam back along the trail, 0..2π
const behind = (a: number, beam: number) => {
  const d = (beam - a) % (Math.PI * 2)
  return d < 0 ? d + Math.PI * 2 : d
}

type ScopeMarkProps = {
  size?: number
  live?: boolean | 'hover'
  letter?: 'v' | 'l'
  className?: string
}

export function ScopeMark({
  size = 40,
  live = false,
  letter = APP.letter,
  className,
}: ScopeMarkProps) {
  const m = MARKS[letter]
  const box = useRef<HTMLSpanElement>(null)
  const [hover, setHover] = useState(false)
  const still = useAccess((s) => s.still)
  const sweeping = (live === true || (live === 'hover' && hover)) && !still

  useEffect(() => {
    const host = live === 'hover' ? (box.current?.closest('a, button') ?? box.current) : null
    if (!host) return
    const on = () => setHover(true)
    const off = () => setHover(false)
    host.addEventListener('pointerenter', on)
    host.addEventListener('pointerleave', off)
    return () => {
      host.removeEventListener('pointerenter', on)
      host.removeEventListener('pointerleave', off)
    }
  }, [live])
  const sweep = useRef<HTMLCanvasElement>(null)
  const blips = useRef<SVGGElement>(null)

  useEffect(() => {
    const cv = sweep.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx || !sweeping || stillMotion()) return
    const g = blips.current
    const px = cv.width / N
    const t0 = performance.now()
    let frame = 0
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      if (cv.checkVisibility?.() === false) return // the logo of the other layout
      const beam = (((now - t0) % TURN) / TURN) * Math.PI * 2
      ctx.clearRect(0, 0, cv.width, cv.height)
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue(m.accent)
      for (const c of m.field) {
        const trail = behind(c.a, beam) / 1.1
        if (trail > 1) continue
        ctx.globalAlpha = 0.4 * (1 - trail)
        ctx.fillRect(c.x * px, c.y * px, px, px)
      }
      g?.childNodes.forEach((n, i) => {
        const fade = 1 - behind(m.blips[i].a, beam) / (Math.PI * 2)
        ;(n as SVGRectElement).setAttribute('opacity', String(0.15 + 0.85 * fade ** 2))
      })
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      ctx.clearRect(0, 0, cv.width, cv.height)
      g?.childNodes.forEach((n, i) =>
        (n as SVGRectElement).setAttribute('opacity', String(m.blips[i].rest)),
      )
    }
  }, [sweeping, m])

  return (
    <span
      ref={box}
      data-mark={letter}
      className={`relative inline-block shrink-0 ${className ?? ''}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox={`0 0 ${N} ${N}`} width={size} height={size} aria-hidden>
        <path d={m.lit} fill={`var(${m.accent})`} />
        <path d={m.ink} fill="currentColor" />
        <g ref={blips}>
          {m.blips.map((b) => (
            <rect
              key={`${b.x}-${b.y}`}
              x={b.x}
              y={b.y}
              width={b.s}
              height={b.s}
              fill={`var(${b.colour})`}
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
