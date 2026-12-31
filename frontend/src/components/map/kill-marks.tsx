import { Skull, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { at, type Place } from './replay'

type Spot = Pick<Place, 'u' | 'v'>

export type KillMark = Place & { victim: string; origin: Spot | null; look: string }

type KillMarksProps = { kills: KillMark[]; t: number; flash: number }

export function KillMarks({ kills, t, flash }: KillMarksProps) {
  const past = kills.filter((k) => k.t <= t)
  return (
    <>
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 size-full"
      >
        {past.map(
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
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
                className={k.look}
              />
            ),
        )}
      </svg>
      {past.map((k) => (
        <span
          key={`${k.t}${k.victim}`}
          aria-hidden
          className={cn('absolute -translate-1/2', k.look)}
          style={at(k)}
        >
          {t - k.t < flash ? (
            <X strokeWidth={4} className="size-5 motion-safe:animate-pulse" />
          ) : (
            <Skull className="size-4 opacity-45" />
          )}
        </span>
      ))}
    </>
  )
}
