import type { ReactNode } from 'react'
import { useOutline } from '@/api/generated'
import { mapTitle } from '@/lib/format'
import type { Cell } from '@/lib/layer'
import { MAPS } from '@/lib/val-assets'


type Outline = { callouts: { name: string; cell: number }[]; callout_grid: number }

/** Callout labels drawn over the dots; a label too close to one already placed is skipped so names never overlap. */
function placed(o: Outline | undefined) {
  const out: { name: string; x: number; y: number }[] = []
  for (const c of o?.callouts ?? []) {
    const x = ((c.cell % o!.callout_grid) + 0.5) / o!.callout_grid
    const y = (Math.floor(c.cell / o!.callout_grid) + 0.5) / o!.callout_grid
    if (out.every((p) => Math.abs(p.x - x) > 0.16 || Math.abs(p.y - y) > 0.05)) out.push({ name: c.name, x, y })
  }
  return out
}

/** Square minimap; children draw in a 0..1 frame (u across, v down), which is the layer frame of the API. */
export function Minimap({ map, children, size = 520 }: { map: string; children?: ReactNode; size?: number }) {
  const outline = useOutline(map, { query: { staleTime: Infinity } })
  const o = outline.data?.status === 200 ? outline.data.data : undefined
  return (
    <div className="relative shrink-0 overflow-hidden rounded-lg bg-raised" style={{ width: size, maxWidth: '100%', aspectRatio: '1' }}>
      {MAPS.has(map) ? (
        <img src={`/val/map-${map}.webp`} alt={`${mapTitle(map)} minimap`} className="absolute inset-0 size-full opacity-80" />
      ) : (
        <span className="absolute bottom-2 left-3 text-caption text-faint">No minimap image for {mapTitle(map)}</span>
      )}
      <svg viewBox="0 0 1 1" className="absolute inset-0 size-full">
        {children}
        {placed(o).map((c) => (
          <text
            key={c.name}
            x={c.x}
            y={c.y}
            fontSize={0.024}
            textAnchor="middle"
            fill="var(--muted-foreground)"
            pointerEvents="none"
            stroke="var(--background)"
            strokeWidth={0.006}
            paintOrder="stroke"
          >
            {c.name}
          </text>
        ))}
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
