import type { Ref } from 'react'
import { drawn, type Hat, type Outfit } from '@/lib/app/hats'
import { type Thing, thing } from '@/lib/app/things'
import { type Fills, FINE, light, type Look, shade, snowman } from '@/lib/app/winter-art'
import { cn } from '@/lib/utils'
import { RealPicture } from './real-picture'
import { Sprite } from './sprite'

const HAND = { x: -1, y: 9 } // held away from his face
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

export const scarfOf = (of: string): Fills => ({ b: of, y: light(of), z: shade(of) })

type WornProps = {
  hat?: Hat
  scarf: string
  rows: readonly string[]
  /** cells from the top of the figure to the top of its head */
  low?: number
}

/** A figure in a hat and a scarf, with one line around it. */
export function Worn({ hat, scarf, rows, low = 0 }: WornProps) {
  const top = hat && drawn(hat)
  return (
    <span className="edged relative block">
      <Sprite rows={rows} fills={scarfOf(scarf)} className="relative" />
      {top && (
        <span
          className="absolute"
          style={{ left: HAT_X * FINE, top: (low - top.rise) * FINE }}
          data-hat={hat[0]}
        >
          <Sprite rows={top.rows} fills={top.fills} className={LIFTS} />
        </span>
      )}
    </span>
  )
}

type DressedProps = { wear: Outfit; look: Look; held: Ref<HTMLSpanElement> }

export const Dressed = ({ wear, look, held }: DressedProps) => (
  <>
    <Worn hat={wear.hat} scarf={wear.scarf} rows={snowman(look)} />
    {wear.thing && <Held ref={held} held={wear.thing} />}
  </>
)
