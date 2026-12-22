import { useEffect, useRef, useState } from 'react'
import { useHeadPick } from '@/hooks/use-head-pick'
import { COLLAGE, picturesOf } from '@/lib/game/head-art'
import { followMask } from './head-mask'

const TINT = 'linear-gradient(90deg, black 15%, transparent 70%)'
const FADE_MS = 650
const EDGE = 'inset 0 0 48px 12px rgb(var(--shadow-ink) / 0.75)'
const SEAM =
  'inset 14px 0 18px -10px rgb(var(--shadow-ink) / 0.8), inset -14px 0 18px -10px rgb(var(--shadow-ink) / 0.8)'
const SLICE_STAGGER_MS = 70

type Layer = { id: number; pick?: string; fresh: boolean }

let lastArt: string | undefined

type ArtLayerProps = { pick?: string; fresh: boolean }

function ArtLayer({ pick, fresh }: ArtLayerProps) {
  const [shown, setShown] = useState(!fresh)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const fade = `absolute inset-0 motion-safe:transition-opacity motion-safe:duration-650 motion-safe:ease-out ${shown ? 'opacity-100' : 'opacity-0'}`
  if (pick) {
    return (
      <div className={fade}>
        {picturesOf(pick).map((style) => (
          <div
            key={style.backgroundImage}
            className="absolute inset-0 bg-no-repeat"
            style={{ backgroundPosition: 'center 22%', ...style }}
          />
        ))}
      </div>
    )
  }
  return (
    <div className={`${fade} flex`}>
      {COLLAGE.map((image, index) => (
        <div
          key={image}
          className={`${index < 3 ? '' : 'hidden md:block '}flex-1 bg-cover motion-safe:transition-[opacity,translate] motion-safe:duration-650 motion-safe:ease-out ${shown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}
          style={{
            backgroundImage: image,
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

export function HeadArt({ map, wait }: HeadArtProps) {
  const pick = useHeadPick(map)
  const wanted = wait ? lastArt : pick
  useEffect(() => {
    lastArt = wanted
  }, [wanted])
  const [layers, setLayers] = useState<Layer[]>([{ id: 0, pick: wanted, fresh: false }])
  const nextId = useRef(1)
  const current = layers[layers.length - 1]
  useEffect(() => {
    if (current.pick === wanted) return
    setLayers((all) => [...all, { id: nextId.current++, pick: wanted, fresh: true }].slice(-2))
  }, [wanted, current.pick])
  useEffect(() => {
    if (layers.length < 2) return
    const timer = setTimeout(() => setLayers((all) => all.slice(-1)), FADE_MS)
    return () => clearTimeout(timer)
  }, [layers])
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (box.current) return followMask(box.current)
  }, [])
  return (
    <div
      ref={box}
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-60 print:hidden"
    >
      {layers.map((layer) => (
        <ArtLayer key={layer.id} pick={layer.pick} fresh={layer.fresh} />
      ))}
      <div
        className="absolute inset-0 bg-brand mix-blend-color"
        style={{ maskImage: TINT, WebkitMaskImage: TINT }}
      />
      <div className="absolute inset-0" style={{ boxShadow: EDGE }} />
    </div>
  )
}
