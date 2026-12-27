import { useEffect, useRef, useState } from 'react'
import { useHeadArt } from '@/hooks/use-head-art'
import { type HeadPicture, loaded } from '@/lib/app/head-picture'
import { followMask } from './head-mask'

const TINT = 'linear-gradient(90deg, black 15%, transparent 70%)'
const FADE_MS = 650
const EDGE = 'inset 0 0 48px 12px rgb(var(--shadow-ink) / 0.75)'
const SEAM =
  'inset 14px 0 18px -10px rgb(var(--shadow-ink) / 0.8), inset -14px 0 18px -10px rgb(var(--shadow-ink) / 0.8)'
const SLICE_STAGGER_MS = 70
const DONE_MS = FADE_MS + 7 * SLICE_STAGGER_MS // the last slice is in: the picture below can go
const EASE = 'motion-safe:duration-650 motion-safe:ease-out'

type Layer = { key: number; art: HeadPicture; fresh: boolean }

let lastArt: HeadPicture | undefined

type ArtLayerProps = { art: HeadPicture; fresh: boolean; onPick?: HeadPicture['onPick'] }

// The mouse way to a choice that the filters and tiles offer to everybody.
function ArtLayer({ art, fresh, onPick }: ArtLayerProps) {
  const [shown, setShown] = useState(!fresh)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const press = `${onPick ? 'cursor-pointer' : 'cursor-default'} md:pointer-events-auto`
  const fade = `absolute inset-0 motion-safe:transition-opacity ${EASE} ${shown ? 'opacity-100' : 'opacity-0'}`
  if (art.pictures) {
    return (
      <button
        type="button"
        tabIndex={-1}
        data-tip={onPick && 'Show all again'}
        onClick={() => onPick?.()}
        className={`${fade} block w-full bg-card ${onPick ? press : ''}`}
      >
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
      </button>
    )
  }
  return (
    <div className={`${fade} flex justify-end`}>
      {art.slices?.map(({ id, image, size = 'cover', at = 'center 12%', tip }, index, all) => (
        <button
          key={tip ?? id}
          type="button"
          tabIndex={-1}
          data-tip={tip}
          onClick={() => onPick?.(id)}
          className={`${index < all.length - 3 ? 'hidden md:block ' : ''}${tip ? press : ''} w-[132px] min-w-0 bg-card bg-no-repeat hover:brightness-125 motion-safe:transition-[opacity,translate,filter] ${EASE} ${shown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}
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
  useEffect(() => {
    if (!art) return
    lastArt = art
    if (art.id === shown) return
    let live = true
    void loaded(art).then(() => {
      if (live) setLayers((all) => [...all, { key: nextKey.current++, art, fresh: true }].slice(-2))
    })
    return () => {
      live = false
    }
    // the same picture comes as a new object on every render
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
        return (
          <ArtLayer
            key={layer.key}
            art={live ? art : layer.art}
            fresh={layer.fresh}
            onPick={live ? art.onPick : undefined}
          />
        )
      })}
      <div
        className="absolute inset-0 bg-brand mix-blend-color"
        style={{ maskImage: TINT, WebkitMaskImage: TINT }}
      />
      <div className="absolute inset-0" style={{ boxShadow: EDGE }} />
    </div>
  )
}
