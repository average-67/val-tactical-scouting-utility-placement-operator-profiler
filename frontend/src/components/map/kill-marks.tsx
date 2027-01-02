import { Skull } from 'lucide-react'
import { rem } from '@/lib/app/grow'
import { tipOn } from '@/lib/app/tips/tips'
import { cn } from '@/lib/utils'
import { at, type Place } from './replay'

type Spot = Pick<Place, 'u' | 'v'>

export type KillMark = Place & {
  victim: string
  origin: Spot | null
  look: string
  name: string
}

type KillMarksProps = { kills: KillMark[]; t: number; flash: number; hide?: number }

const FAINT = 0.3
const AGED = 0.8

export function KillMarks({ kills, t, flash, hide = Infinity }: KillMarksProps) {
  const shown = kills.filter((k) => k.t <= t && t - k.t <= hide)
  const fade = (age: number) => (hide === Infinity ? 0 : (age - flash) / hide)
  return (
    <>
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 size-full"
      >
        {shown.map(
          (k) =>
            k.origin &&
            t - k.t < flash && (
              <line
                key={`${k.t}${k.victim}`}
                x1={k.origin.u}
                y1={k.origin.v}
                x2={k.u}
                y2={k.v}
                stroke="currentColor"
                strokeWidth={rem(2)}
                vectorEffect="non-scaling-stroke"
                className={k.look}
              />
            ),
        )}
      </svg>
      {shown.map((k) => {
        const fresh = t - k.t < flash
        return (
          <span
            key={`${k.t}${k.victim}`}
            aria-hidden
            {...tipOn(k.name)}
            className={cn(
              'absolute grid -translate-1/2 place-items-center rounded-full',
              fresh && 'z-10 bg-background/85 p-0.5 motion-safe:animate-pulse',
              k.look,
            )}
            style={{ ...at(k), opacity: fresh ? 1 : Math.max(FAINT, AGED - fade(t - k.t)) }}
          >
            <Skull strokeWidth={2.5} className={fresh ? 'size-6' : 'size-4'} />
          </span>
        )
      })}
    </>
  )
}
