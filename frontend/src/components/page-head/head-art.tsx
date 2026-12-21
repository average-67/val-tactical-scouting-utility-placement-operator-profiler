import { useSearch } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { useOverview } from '@/api/generated'
import { stillMotion } from '@/lib/app/motion'
import { useTheme } from '@/lib/app/theme'
import { isMapSlug } from '@/lib/game/head-maps'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { mapTitle } from '@/lib/text/format'

// one dot per CELL css px; bright parts of the minimap get bigger, stronger dots
const CELL = 6
const FADE = 'linear-gradient(90deg, transparent 22%, black 48%)'

let lastArt: string | undefined

function drawMinimap(cv: HTMLCanvasElement, img: HTMLImageElement) {
  const dpr = globalThis.devicePixelRatio || 1
  const w = cv.clientWidth
  const h = cv.clientHeight
  cv.width = Math.round(w * dpr)
  cv.height = Math.round(h * dpr)
  const ctx = cv.getContext('2d')
  if (!ctx || !w || !h) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const size = Math.round(h * 1.5)
  const n = Math.ceil(size / CELL)
  const small = document.createElement('canvas')
  small.width = small.height = n
  const sc = small.getContext('2d', { willReadFrequently: true })
  if (!sc) return
  sc.drawImage(img, 0, 0, n, n)
  const px = sc.getImageData(0, 0, n, n).data
  const x0 = Math.round(w * 0.56 - size / 2)
  const y0 = Math.round((h - size) / 2)
  ctx.fillStyle = getComputedStyle(cv).color
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4
      if (px[i + 3] < 110) continue
      const lum = (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 255
      ctx.globalAlpha = 0.14 + 0.36 * lum
      const dot = lum > 0.6 ? 3 : 2
      ctx.fillRect(x0 + x * CELL, y0 + y * CELL, dot, dot)
    }
  }
}

function Minimap({ map }: { map: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const img = new Image()
    let ready = false
    const draw = () => ready && drawMinimap(cv, img)
    img.onload = () => {
      ready = true
      draw()
      if (!stillMotion()) cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480 })
    }
    img.src = `/val/map/${map}.webp`
    const size = new ResizeObserver(draw)
    size.observe(cv)
    const unsubscribe = useTheme.subscribe(draw)
    return () => {
      size.disconnect()
      unsubscribe()
    }
  }, [map])
  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-y-0 right-0 h-full w-full text-foreground"
      style={{ maskImage: FADE, WebkitMaskImage: FADE }}
    />
  )
}

type HeadArtProps = { team?: string; window?: string; map?: string; wait?: boolean }

// The header's art: the map in view drawn as pixel dots, and a pixel ruler along the bottom edge
// that names the map. With no map chosen it is the team's most played map in the window.
export function HeadArt({ team, window = WindowKind.all, map: shown, wait }: HeadArtProps) {
  const { map: searched } = useSearch({ strict: false }) as { map?: unknown }
  const ov = ok(useOverview(team ?? '', { window }, { query: { enabled: !!team } }).data)
  const asked = shown ?? searched
  const chosen = isMapSlug(asked) ? asked : undefined
  const most = ov?.maps[0]?.map
  const map = wait ? lastArt : (chosen ?? (isMapSlug(most) ? most : undefined))
  useEffect(() => {
    lastArt = map
  }, [map])
  const label = map && (!chosen && map === most ? `${mapTitle(map)}, most played` : mapTitle(map))
  return (
    <div className="pointer-events-none absolute inset-0 print:hidden">
      {map && <Minimap key={map} map={map} />}
      <div className="absolute inset-x-(--g) bottom-3 flex items-end gap-4">
        <span aria-hidden className="head-ruler h-2.5 flex-1" />
        {label && (
          <span className="font-mono text-caption leading-none text-faint uppercase">{label}</span>
        )}
      </div>
    </div>
  )
}
