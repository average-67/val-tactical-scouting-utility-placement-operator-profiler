import { type ReactNode, useEffect, useRef, useState } from 'react'
import { tipOn } from '@/lib/app/tips'
import { useHeadArt } from '@/hooks/use-head-art'
import { type HeadPicture, loaded, type Picture } from '@/lib/app/head-picture'
import { APP } from '@/lib/game/app'
import { ChartKind, type TipCard, type TipData } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { followMask } from './head-mask'

const TINT = 'linear-gradient(90deg, black 15%, transparent 70%)'
const FADE_MS = 650
const EDGE = 'inset 0 0 48px 12px color-mix(in oklab, var(--card) 80%, transparent)'
const SEAM = 'inset 14px 0 18px -10px var(--card), inset -14px 0 18px -10px var(--card)'
const SLICE_STAGGER_MS = 70
const DONE_MS = FADE_MS + 7 * SLICE_STAGGER_MS // the last slice is in: the picture below can go
const EASE = 'motion-safe:duration-650 motion-safe:ease-out'

type Layer = { key: number; art: HeadPicture; fresh: boolean }

let lastArt: HeadPicture | undefined

// "Won: 50% (5/10 maps)", "C9: won 50% (5/10 maps), fewer than 8", "C9: has not played it"
const LINE = /^(.*?): (?:won )?(.*?)(?: \((.*)\))?(, fewer than \d+)?$/

function sliceCard(tip: TipData, picture: ReactNode): TipCard {
  if (typeof tip !== 'string') return { picture, ...tip }
  const [title, ...lines] = tip.split('\n')
  const found = lines.map((line) => LINE.exec(line))
  if (!lines.length || !found.every((f) => f !== null))
    return { title, picture, sub: lines.join(', ') || undefined }
  const rows = found.map(([, name, value, note, few]) => ({ name, value, note, few: !!few }))
  const bars = rows.every((r) => r.note)
    ? rows.map((r) => ({ part: Number.parseFloat(r.value.replace('<', '')), few: r.few }))
    : []
  const sub = `${capitalise(APP.unit)} won`
  const [one] = rows
  if (rows.length > 1 || !one.note)
    return {
      title,
      picture,
      sub,
      ...(bars.length
        ? {
            chart: {
              kind: ChartKind.bars,
              bars: rows.map((r, i) => ({ ...r, ...bars[i], look: SIDE_LOOKS[i] })),
            },
          }
        : { rows }),
    }
  return {
    title,
    picture,
    sub: one.name === 'Won' ? sub : `${one.name}, ${sub.toLowerCase()}`,
    value: one.value,
    count: one.note,
    few: one.few,
    chart: { kind: ChartKind.bars, bars },
  }
}

const SIDE_LOOKS = ['bg-chart-1', 'bg-chart-2']

type SliceArtProps = { slice: Picture }

const SliceArt = ({ slice: { image, size = 'cover', at = 'center 12%' } }: SliceArtProps) => (
  <span
    aria-hidden
    className="block size-9 rounded-sm bg-no-repeat"
    style={{ backgroundImage: `url(${image})`, backgroundSize: size, backgroundPosition: at }}
  />
)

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
          {...tipOn(tip && sliceCard(tip, <SliceArt slice={{ image, size, at }} />))}
          className={`${index < all.length - 3 ? 'hidden md:block ' : ''}${tip ? 'md:pointer-events-auto' : ''} w-[132px] min-w-0 bg-card bg-no-repeat motion-safe:transition-[opacity,translate] ${EASE} ${shown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}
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
