import type { Ref } from 'react'
import { feature } from '@/lib/app/features'
import { drawn, type Outfit } from '@/lib/app/hats'
import { type Thing, thing } from '@/lib/app/things'
import { FINE, light, type Look, shade, snowman } from '@/lib/app/winter-art'
import { cn } from '@/lib/utils'
import { RealPicture } from './real-picture'
import { Sprite } from './sprite'

const HAND = { x: -2, y: 9 } // held away from his face
const HAT_X = -2 // a hat is drawn wider than he is
const IN_HAND = 0.6 // of the size it is drawn at: he is small
const LIFTS =
  'motion-safe:transition-[translate] motion-safe:duration-500 motion-safe:ease-out group-hover:-translate-y-1'

type HeldProps = { held: Thing; ref: Ref<HTMLSpanElement> }

function Held({ held, ref }: HeldProps) {
  const full = thing(held)
  const picture = { ...full, cells: Math.round(full.cells * IN_HAND) }
  const { cells, tall, at } = picture
  const size = { width: cells * FINE, height: Math.round(cells * tall) * FINE }
  // from its corner to where he grips it
  const x = at[0] * size.width
  const y = at[1] * size.height
  return (
    <span
      ref={ref}
      className="absolute"
      style={{
        left: HAND.x * FINE - x,
        top: (HAND.y + 1) * FINE - y,
        transformOrigin: `${x}px ${y}px`,
      }}
    >
      <RealPicture of={picture} size={size} className={cn('edged pixels max-w-none', LIFTS)} />
    </span>
  )
}

const tinted = (skin: string, snow: string) => `color-mix(in oklab, ${skin} 60%, var(${snow}))`

type DressedProps = {
  wear: Outfit
  look: Look
  hat: Ref<HTMLSpanElement>
  held: Ref<HTMLSpanElement>
}

/** From back to front: what is behind him, himself in his coat, the hat, his face, what he holds. One line goes around him, one around what he holds. */
export function Dressed({ wear, look, hat, held }: DressedProps) {
  const top = drawn(wear.hat)
  const { coat, scarf, skin, arms, hair = coat } = wear
  const body = {
    a: coat,
    l: light(coat),
    e: shade(coat),
    b: scarf,
    y: light(scarf),
    z: shade(scarf),
    ...(skin && { w: tinted(skin, '--snow-cap'), s: tinted(skin, '--snow-shade') }),
    ...(arms && { t: arms }),
  }
  const worn = {
    a: coat,
    l: light(coat),
    b: shade(coat),
    c: scarf,
    h: hair,
    j: shade(hair),
  }
  const layer = (behind: boolean) =>
    (wear.on ?? []).map((name) => {
      const piece = feature(name, look)
      if (!!piece.behind !== behind) return null
      return (
        <span
          key={name}
          className="absolute"
          style={{ left: piece.x * FINE, top: piece.y * FINE }}
          data-feature={name}
        >
          <Sprite rows={piece.rows} fills={worn} />
        </span>
      )
    })
  return (
    <>
      <span className="edged relative block">
        {layer(true)}
        <Sprite rows={snowman(look, wear.cut)} fills={body} className="relative" />
        <span ref={hat} className="absolute" style={{ left: HAT_X * FINE, top: -top.rise * FINE }}>
          <Sprite rows={top.rows} fills={top.fills} className={LIFTS} />
        </span>
        {layer(false)}
      </span>
      <Held ref={held} held={wear.thing} />
    </>
  )
}
