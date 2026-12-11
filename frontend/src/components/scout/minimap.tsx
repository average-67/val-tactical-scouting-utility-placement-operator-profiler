import type { ReactNode } from 'react'
import { useOutline } from '@/api/generated'
import { mapTitle } from '@/lib/format'
import type { Cell } from '@/lib/layer'

// shortcut: only ten catalog minimaps are extracted; abyss, corrode and summit get a plain tile with the same cell frame.
const HAVE = new Set('ascent bind breeze fracture haven icebox lotus pearl split sunset'.split(' '))

/** Square minimap; children draw in a 0..1 frame (u across, v down), which is the layer frame of the API. */
export function Minimap({ map, children, size = 520 }: { map: string; children?: ReactNode; size?: number }) {
  const outline = useOutline(map, { query: { staleTime: Infinity } })
  const o = outline.data?.status === 200 ? outline.data.data : undefined
  return (
    <div className="relative shrink-0 overflow-hidden rounded-lg bg-secondary" style={{ width: size, height: size }}>
      {HAVE.has(map) ? (
        <img src={`/val/map-${map}.webp`} alt={`${mapTitle(map)} minimap`} className="absolute inset-0 size-full opacity-80" />
      ) : (
        <span className="absolute bottom-2 left-3 text-caption text-faint">No minimap image for {mapTitle(map)}</span>
      )}
      <svg viewBox="0 0 1 1" className="absolute inset-0 size-full">
        {o?.callouts.map((c) => (
          <text
            key={c.name}
            x={((c.cell % o.callout_grid) + 0.5) / o.callout_grid}
            y={(Math.floor(c.cell / o.callout_grid) + 0.5) / o.callout_grid}
            fontSize={0.026}
            textAnchor="middle"
            fill="var(--foreground)"
            stroke="var(--background)"
            strokeWidth={0.006}
            paintOrder="stroke"
          >
            {c.name}
          </text>
        ))}
        {children}
      </svg>
    </div>
  )
}

/** One dot per cell, sized by its count, coloured by side: attack red, defence teal. */
export function CellDots({ cells, max }: { cells: Cell[]; max?: number }) {
  const top = max ?? Math.max(1, ...cells.map((c) => c.count))
  return (
    <>
      {cells.map((c, i) => (
        <circle
          key={i}
          cx={c.u}
          cy={c.v}
          r={0.012 + 0.022 * Math.sqrt(c.count / top)}
          fill={c.side === 'attacker' ? 'var(--side-1)' : 'var(--side-2)'}
          fillOpacity={0.7}
          stroke="var(--background)"
          strokeWidth={0.003}
        >
          <title>{`${c.count} casts`}</title>
        </circle>
      ))}
    </>
  )
}
