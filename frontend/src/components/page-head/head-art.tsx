import { useSearch } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { COLLAGE_MAPS, isMapSlug, splashUrl } from '@/lib/game/head-maps'
import { useCarry } from '@/lib/nav/carry'

// the art dissolves into pixel dots towards the title: an ordered (Bayer) dither picks which
// PX cells show, and every shown cell is the same DOT square, so all dots are one size
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const PX = 4
const DOT = 3

function ditherMask(el: HTMLElement) {
  const w = Math.ceil(el.clientWidth / PX)
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d')
  if (!ctx || !w) return
  c.width = w * PX
  c.height = 4 * PX
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < w; x++) {
      const k = (x / w - 0.12) / 0.5
      if (k >= 1) ctx.fillRect(x * PX, y * PX, PX, PX)
      else if (BAYER[y * 4 + (x % 4)] / 16 < k) ctx.fillRect(x * PX, y * PX, DOT, DOT)
    }
  const mask = `url(${c.toDataURL()}) 0 0 / ${w * PX}px ${4 * PX}px repeat-y`
  el.style.mask = mask
  el.style.setProperty('-webkit-mask', mask)
}

// the dots take the brand colour, fading back to the photo's own colours on the right
const TINT = 'linear-gradient(90deg, black 15%, transparent 70%)'
const FADE_MS = 650
// each image's borders sink into shadow, so the art reads as part of the card, not pasted in
const EDGE = 'inset 0 0 48px 12px rgb(var(--shadow-ink) / 0.75)'
const SEAM =
  'inset 14px 0 18px -10px rgb(var(--shadow-ink) / 0.8), inset -14px 0 18px -10px rgb(var(--shadow-ink) / 0.8)'
const SLICE_STAGGER_MS = 70

type Layer = { id: number; map?: string; fresh: boolean }

let lastArt: string | undefined

type ArtLayerProps = { map?: string; fresh: boolean }

function ArtLayer({ map, fresh }: ArtLayerProps) {
  const [shown, setShown] = useState(!fresh)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const fade = `absolute inset-0 motion-safe:transition-opacity motion-safe:duration-650 motion-safe:ease-out ${shown ? 'opacity-100' : 'opacity-0'}`
  if (map) {
    return (
      <div
        className={`${fade} bg-cover`}
        style={{ backgroundImage: splashUrl(map), backgroundPosition: 'center 22%' }}
      />
    )
  }
  return (
    <div className={`${fade} flex`}>
      {COLLAGE_MAPS.map((name, index) => (
        <div
          key={name}
          className={`${index < 3 ? '' : 'hidden md:block '}flex-1 bg-cover motion-safe:transition-[opacity,translate] motion-safe:duration-650 motion-safe:ease-out ${shown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}
          style={{
            backgroundImage: splashUrl(name),
            backgroundPosition: 'center 22%',
            transitionDelay: `${index * SLICE_STAGGER_MS}ms`,
            boxShadow: SEAM,
          }}
        />
      ))}
    </div>
  )
}

type HeadArtProps = { map?: string; wait?: boolean }

export function HeadArt({ map: shown, wait }: HeadArtProps) {
  const { map } = useSearch({ strict: false }) as { map?: unknown }
  const carried = useCarry((s) => s.map)
  // the map the coach chose, in the address or carried from another tab, beats the tab's own pick
  const asked = [map, carried, shown].find(isMapSlug)
  const wanted = wait ? lastArt : isMapSlug(asked) ? asked : undefined
  useEffect(() => {
    lastArt = wanted
  }, [wanted])
  const [layers, setLayers] = useState<Layer[]>([{ id: 0, map: wanted, fresh: false }])
  const nextId = useRef(1)
  const current = layers[layers.length - 1]
  useEffect(() => {
    if (current.map === wanted) return
    setLayers((all) => [...all, { id: nextId.current++, map: wanted, fresh: true }].slice(-2))
  }, [wanted, current.map])
  useEffect(() => {
    if (layers.length < 2) return
    const timer = setTimeout(() => setLayers((all) => all.slice(-1)), FADE_MS)
    return () => clearTimeout(timer)
  }, [layers])
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const size = new ResizeObserver(() => ditherMask(el))
    size.observe(el)
    return () => size.disconnect()
  }, [])
  return (
    <div
      ref={box}
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-45 print:hidden"
    >
      {layers.map((layer) => (
        <ArtLayer key={layer.id} map={layer.map} fresh={layer.fresh} />
      ))}
      <div
        className="absolute inset-0 bg-brand mix-blend-color"
        style={{ maskImage: TINT, WebkitMaskImage: TINT }}
      />
      <div className="absolute inset-0" style={{ boxShadow: EDGE }} />
    </div>
  )
}
