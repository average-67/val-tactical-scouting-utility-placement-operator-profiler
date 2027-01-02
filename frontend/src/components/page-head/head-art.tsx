import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { tipOn } from '@/lib/app/tips/tips'
import { useHeadArt } from '@/hooks/data/use-head-art'
import { type HeadPicture, loaded } from '@/lib/app/head-picture'
import { followMask } from './head-mask'

const TINT = 'linear-gradient(90deg, black 15%, transparent 70%)'
const FADE_MS = 650
const EDGE = 'inset 0 0 3rem 0.75rem color-mix(in oklab, var(--card) 80%, transparent)'
const SEAM =
  'inset 0.875rem 0 1.125rem -0.625rem var(--card), inset -0.875rem 0 1.125rem -0.625rem var(--card)'
const SLICE_STAGGER_MS = 70
const DONE_MS = FADE_MS + 7 * SLICE_STAGGER_MS
const EASE = 'motion-safe:duration-650 motion-safe:ease-out'

type Layer = { key: number; art: HeadPicture; fresh: boolean }

let lastArt: HeadPicture | undefined

type ArtLayerProps = { art: HeadPicture; fresh: boolean }

function ArtLayer({ art, fresh }: ArtLayerProps) {
  const [shown, setShown] = useState(!fresh)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const fade = `absolute inset-0 motion-safe:transition-opacity ${EASE} ${shown ? 'opacity-100' : 'opacity-0'}`
  if (art.pictures) {
    return (
      <div className={`${fade} bg-card`}>
        {art.pictures.map(({ image, size, at }) => (
          <span
            key={image}
            className="absolute inset-0 bg-no-repeat"
            style={{
              backgroundImage: `url(${image})`,
              backgroundSize: size,
              backgroundPosition: at,
            }}
          />
        ))}
      </div>
    )
  }
  return (
    <div className={`${fade} flex justify-end`}>
      {art.slices?.map(({ image, size = 'cover', at = 'center 12%', tip }, index, all) => (
        <span
          key={index}
          {...tipOn(tip)}
          className={`${index < all.length - 3 ? 'hidden md:block ' : ''}${tip ? 'md:pointer-events-auto' : ''} w-33 min-w-0 bg-card bg-no-repeat motion-safe:transition-[opacity,translate] ${EASE} ${shown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}
          style={{
            backgroundImage: `url(${image})`,
            backgroundSize: size,
            backgroundPosition: at,
            transitionDelay: shown && !fresh ? undefined : `${index * SLICE_STAGGER_MS}ms`,
            boxShadow: SEAM,
          }}
        />
      ))}
    </div>
  )
}

export function HeadArt() {
  const art = useHeadArt()
  const [layers, setLayers] = useState<Layer[]>(() => {
    const first = lastArt ?? art
    return first ? [{ key: 0, art: first, fresh: false }] : []
  })
  const nextKey = useRef(1)
  const shown = layers.at(-1)?.art.id
  const latest = useEffectEvent(() => art)
  useEffect(() => {
    const next = latest()
    if (!next) return
    lastArt = next
    if (next.id === shown) return
    let live = true
    void loaded(next).then(() => {
      if (!live) return
      setLayers((all) => [...all, { key: nextKey.current++, art: next, fresh: true }].slice(-2))
    })
    return () => {
      live = false
    }
  }, [art?.id, shown])
  useEffect(() => {
    if (layers.length < 2) return
    const timer = setTimeout(() => setLayers((all) => all.slice(-1)), DONE_MS)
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
      {layers.map((layer) => {
        const live = layer.art.id === art?.id
        return <ArtLayer key={layer.key} art={live ? art : layer.art} fresh={layer.fresh} />
      })}
      <div
        className="absolute inset-0 bg-brand mix-blend-color"
        style={{ maskImage: TINT, WebkitMaskImage: TINT }}
      />
      <div className="absolute inset-0" style={{ boxShadow: EDGE }} />
    </div>
  )
}
