import { useLayoutEffect, useRef, useState } from 'react'
import { CastIcon, WeaponImage } from '@/components/shared/pictures/icons'
import { grown, rem } from '@/lib/app/grow'
import type { Taken } from '@/lib/game/callouts'
import { hasWeaponImage } from '@/lib/game/val-assets'
import type { Reach } from '@/lib/map/reach'
import { cn } from '@/lib/utils'
import { MapFloor, MapNames, PLATE } from './map-floor'
import { layOut, markBox, sideColour } from './mark-logic'
import { ReachLayer } from './reach-layer'
import type { MapPoint } from './use-map-view'

const SIZE = 576
const TOWARDS_END = 0.35
const TAGS = 44
const FADED = 0.4

export const CROP_TONE = 'var(--raised)'

const centreOf = ({ u, v }: MapPoint, end: Reach['end']) =>
  end
    ? { u: u + (end.x / 100 - u) * TOWARDS_END, v: v + (end.y / 100 - v) * TOWARDS_END }
    : { u, v }

const clamp = (low: number, at: number, high: number) => Math.min(Math.max(low, at), high)

function useWholeNames({ u, v }: { u: number; v: number }) {
  const window = useRef<HTMLDivElement>(null)
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = window.current
    if (!el) return
    const read = () => setSize({ w: el.clientWidth / grown(), h: el.clientHeight / grown() })
    read()
    const sizes = new ResizeObserver(read)
    sizes.observe(el)
    return () => sizes.disconnect()
  }, [])
  const size = Math.max(w, SIZE)
  const left = clamp(0, u * size - w / 2, size - w)
  const top = clamp(0, v * size - h / 2, size - h)
  const shows = (box: Taken) =>
    (box.u - box.w) * size >= left + FADED * w &&
    (box.u + box.w) * size <= left + w &&
    (box.v - box.h) * size >= top + TAGS &&
    (box.v + box.h) * size <= top + h &&
    ((box.u + box.w) * size <= left + w - TAGS || (box.v + box.h) * size <= top + h - TAGS)
  return { window, shows, width: size }
}

type MapCropProps = { map: string; points: MapPoint[]; reach?: Reach }

export function MapCrop({ map, points, reach }: MapCropProps) {
  const top = Math.max(1, ...points.map((p) => p.weight))
  const { marks, names, taken } = layOut(points, top, SIZE)
  const { u, v } = centreOf(points[0], reach?.end)
  const { window, shows, width } = useWholeNames({ u, v })
  const size = `max(100cqw, ${rem(SIZE)})`
  return (
    <div ref={window} aria-hidden className="stage absolute inset-0 [container-type:size]">
      <div
        className="absolute aspect-square"
        style={{
          width: size,
          left: `clamp(100cqw - ${size}, 50cqw - ${u} * ${size}, 0px)`,
          top: `clamp(100cqh - ${size}, 50cqh - ${v} * ${size}, 0px)`,
        }}
      >
        <MapFloor map={map} />
        {reach && <ReachLayer reaches={[reach]} active={reach.id} />}
        <MapNames map={map} taken={taken} width={width} shows={shows} />
        {marks.map((p) => {
          const { w, h } = markBox(p, top)
          return (
            <span
              key={p.id}
              className="absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-sm border-[0.125rem] border-background shadow-[0_2px_6px_rgb(var(--shadow-ink)/0.5)]"
              style={{
                left: `${p.u * 100}%`,
                top: `${p.v * 100}%`,
                width: rem(w + 4),
                height: rem(h + 4),
                background: sideColour(p.side),
              }}
            >
              {p.agent && p.ability && (
                <CastIcon agent={p.agent} ability={p.ability} size={h - 2} />
              )}
              {p.weapon && hasWeaponImage(p.weapon) && (
                <WeaponImage weapon={p.weapon} width={w - 4} className="bg-primary-foreground" />
              )}
              {p.tag && names.has(p.id) && (
                <span
                  className={cn(
                    PLATE,
                    'absolute top-full left-1/2 mt-0.5 -translate-x-1/2 font-medium text-foreground',
                  )}
                >
                  {p.tag}
                </span>
              )}
            </span>
          )
        })}
      </div>
      <div className="absolute inset-x-0 top-0 -bottom-6 shadow-[inset_0_0_12px_3px_rgb(var(--shadow-ink)/0.6)] in-data-[theme=light]:shadow-[inset_0_0_10px_1px_rgb(var(--shadow-ink)/0.18)]" />
    </div>
  )
}
