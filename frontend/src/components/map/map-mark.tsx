import type { KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'
import { AbilityIcon } from '@/components/shared/icons'
import { AgentIcon } from '@/components/shared/agent-icon'
import { KEEP_SIZE } from './map-zoom'
import { markLabel, markTabIndex, nextIndex, showBadge, sideColour } from './mark-logic'
import { MapMode, type MapPoint } from './use-map-view'

const GROW = 6

type MapMarkProps = {
  point: MapPoint
  mode: MapMode
  size: number
  unit: string
  index: number
  count: number
  on: boolean
  dim: boolean
  pinned: boolean
  hasPin: boolean
  roving: boolean
  register: (id: string, el: HTMLButtonElement | null) => void
  onSelect?: (id?: string) => void
  onHover: (id?: string) => void
  onRove: (id: string) => void
  onMove: (index: number) => void
}

export function MapMark({
  point: p,
  mode,
  size: d,
  unit,
  index,
  count,
  on,
  dim,
  pinned,
  hasPin,
  roving,
  register,
  onSelect,
  onHover,
  onRove,
  onMove,
}: MapMarkProps) {
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape' && hasPin) {
      e.preventDefault()
      onSelect?.(undefined)
      return
    }
    const next = nextIndex(e.key, index, count)
    if (next === undefined) return
    onMove(next)
    e.preventDefault()
  }
  return (
    <button
      ref={(el) => register(p.id, el)}
      className={cn(
        'absolute grid -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer place-items-center rounded-full border-2 border-background text-[length:calc(12px*var(--fs,1))] font-semibold text-primary-foreground transition-[width,height] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        mode === MapMode.icons && 'bg-card',
        mode === MapMode.heat &&
          '!pointer-events-none border-transparent opacity-0 focus-visible:opacity-100',
        on && 'z-10 ring-2 ring-foreground',
        p.ring && !on && 'ring-2 ring-foreground/60',
        dim && 'opacity-45',
      )}
      type="button"
      aria-label={markLabel(p, mode, d, unit)}
      aria-pressed={pinned}
      data-mark=""
      tabIndex={markTabIndex(mode, count, roving)}
      onKeyDown={onKeyDown}
      onClick={(e) => {
        e.stopPropagation()
        onSelect?.(pinned ? undefined : p.id)
      }}
      onMouseEnter={() => onHover(p.id)}
      onMouseLeave={() => onHover(undefined)}
      onFocus={() => {
        onRove(p.id)
        onHover(p.id)
      }}
      onBlur={() => onHover(undefined)}
      style={{
        left: `${p.u * 100}%`,
        top: `${p.v * 100}%`,
        width: on ? d + GROW : d,
        height: on ? d + GROW : d,
        ...KEEP_SIZE,
        background: mode === MapMode.dots ? sideColour(p.side) : undefined,
        opacity: mode === MapMode.dots ? 0.85 : undefined,
      }}
    >
      {showBadge(p, mode, d) && <span>{p.badge}</span>}
      {mode === MapMode.icons &&
        (p.ability ? (
          <AbilityIcon ability={p.ability} size={d - 8} className="!bg-foreground" />
        ) : p.agent ? (
          <AgentIcon name={p.agent} size={d - 4} />
        ) : null)}
      {mode === MapMode.icons && p.side && (
        <span
          aria-hidden
          className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full border border-background"
          style={{ background: sideColour(p.side) }}
        />
      )}
    </button>
  )
}
