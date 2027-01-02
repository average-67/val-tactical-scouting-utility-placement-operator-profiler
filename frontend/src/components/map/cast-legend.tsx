import type { ReactNode } from 'react'
import type { Reach } from '@/lib/map/reach'

const Sign = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 32 16" aria-hidden className="h-4 w-8 shrink-0">
    {children}
  </svg>
)

const THROWN = (
  <>
    <path d="M1 8h24" className="stroke-foreground" strokeWidth="1.5" strokeDasharray="4 3" />
    <rect x="25" y="5" width="6" height="6" className="fill-foreground" />
  </>
)
const LANDS = (
  <circle
    cx="16"
    cy="8"
    r="7"
    className="fill-foreground/15 stroke-foreground"
    strokeWidth="1.5"
    strokeDasharray="4 3"
  />
)
const COVERS = (
  <rect x="2" y="2" width="28" height="12" className="fill-foreground/25 stroke-foreground" />
)

type CastLegendProps = { reaches: Reach[] }

export function CastLegend({ reaches }: CastLegendProps) {
  const signs = [
    { name: 'Thrown from the face to here', on: reaches.some((r) => r.end), sign: THROWN },
    { name: 'Lands about here', on: reaches.some((r) => r.radius && r.guess), sign: LANDS },
    { name: 'The area it covers', on: reaches.some((r) => r.area ?? r.core), sign: COVERS },
  ].filter((s) => s.on)
  return (
    signs.length > 0 && (
      <ul
        aria-label="What the drawings mean"
        className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-label text-muted-foreground"
      >
        {signs.map(({ name, sign }) => (
          <li key={name} className="flex items-center gap-2">
            <Sign>{sign}</Sign>
            {name}
          </li>
        ))}
      </ul>
    )
  )
}
