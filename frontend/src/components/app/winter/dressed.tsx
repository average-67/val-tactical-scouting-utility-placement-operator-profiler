import type { Ref } from 'react'
import { feature } from '@/lib/app/features'
import { drawn, type Outfit } from '@/lib/app/hats'
import { type Thing, thing } from '@/lib/app/things'
import { LINE, type Look, MAN_CELL, snowman } from '@/lib/app/winter-art'
import { cn } from '@/lib/utils'
import { RealPicture } from './real-picture'
import { Sprite } from './sprite'

const NO_LINE = { [LINE]: 'none' } // the hat lies between his outline and him
const HAND = { x: -1, y: 5 }
const LIFTS =
  'motion-safe:transition-[translate] motion-safe:duration-500 motion-safe:ease-out group-hover:-translate-y-1'

type HeldProps = { held: Thing; ref: Ref<HTMLSpanElement> }

function Held({ held, ref }: HeldProps) {
  const { shape, fills } = thing(held)
  const real = 'src' in shape
  const size = real && {
    width: (shape.cells * MAN_CELL) / 2,
    height: (Math.round(shape.cells * shape.tall) * MAN_CELL) / 2,
  }
  // from its corner to the middle of the cell he grips
  const [x, y] = size
    ? [shape.at[0] * size.width, shape.at[1] * size.height]
    : shape.at.map((cells) => (cells + 1.5) * MAN_CELL)
  return (
    <span
      ref={ref}
      className="absolute"
      style={{
        left: (HAND.x + 1.5) * MAN_CELL - x,
        top: (HAND.y + 1.5) * MAN_CELL - y,
        transformOrigin: `${x}px ${y}px`,
      }}
    >
      {real && size ? (
        <RealPicture of={shape} size={size} className={cn('real-thing max-w-none', LIFTS)} />
      ) : (
        !real && <Sprite rows={shape.rows} fills={fills} cell={MAN_CELL} className={LIFTS} />
      )}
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

/** From back to front: what is behind him, his outline, the hat, himself, his face, what he holds. */
export function Dressed({ wear, look, hat, held }: DressedProps) {
  const top = drawn(wear.hat)
  const { coat, scarf, skin, arms, hair = coat } = wear
  const body = {
    a: coat,
    e: `color-mix(in oklab, ${coat} 68%, black)`,
    b: scarf,
    ...(skin && { w: tinted(skin, '--snow-cap'), s: tinted(skin, '--snow-shade') }),
    ...(arms && { t: arms }),
  }
  const extras = (wear.on ?? []).map((name) => ({ name, ...feature(name, look) }))
  const man = snowman(
    look,
    extras.some((e) => e.covers),
  )
  const layer = (behind: boolean) =>
    extras
      .filter((e) => !!e.behind === behind)
      .map(({ name, x, y, rows }) => (
        <span
          key={name}
          className="absolute"
          style={{ left: x * MAN_CELL, top: y * MAN_CELL }}
          data-feature={name}
        >
          <Sprite
            rows={rows}
            fills={{ ...NO_LINE, a: coat, b: body.e, c: scarf, h: hair }}
            cell={MAN_CELL}
          />
        </span>
      ))
  return (
    <>
      {layer(true)}
      <Sprite rows={man} fills={body} cell={MAN_CELL} className="absolute inset-0" />
      <span ref={hat} className="absolute left-0" style={{ top: -top.rise * MAN_CELL }}>
        <Sprite rows={top.rows} fills={top.fills} cell={MAN_CELL} className={LIFTS} />
      </span>
      <Sprite rows={man} fills={{ ...body, ...NO_LINE }} cell={MAN_CELL} className="relative" />
      {layer(false)}
      <Held ref={held} held={wear.thing} />
    </>
  )
}
