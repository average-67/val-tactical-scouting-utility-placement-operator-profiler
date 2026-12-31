import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { stillMotion } from '@/lib/app/motion/motion'
import { clock } from '@/lib/text/format'
import { tipOn } from '@/lib/app/tips/tips'
import { cn } from '@/lib/utils'
import { apart, at, type MapMark, placeAt, type Track } from './replay'

const TICK_MS = 150
const STILL_MS = 900

type MapPlayerProps = {
  label: string
  floor: ReactNode
  length: number
  start?: number
  speed: number
  step: number
  tracks: Track[]
  marks: MapMark[]
  markName: string
  ground?: (t: number) => ReactNode
  children?: (t: number) => ReactNode
}

export function MapPlayer(props: MapPlayerProps) {
  const { label, floor, length, start = 0, speed, step, tracks, marks, markName } = props
  const [t, setT] = useState(start)
  const [on, setOn] = useState(false)
  const playing = on && t < length
  useEffect(() => {
    if (!playing) return
    const every = stillMotion() ? STILL_MS : TICK_MS
    const id = setInterval(
      () => setT((now) => Math.min(length, now + (speed * every) / 1000)),
      every,
    )
    return () => clearInterval(id)
  }, [playing, length, speed])
  const before = marks.findLast((m) => m.t < t)
  const after = marks.find((m) => m.t > t)
  const jump = (to: number) => {
    setOn(false)
    setT(to)
  }
  const press = () => {
    if (t >= length) setT(0)
    setOn(!playing)
  }
  const move = playing ? `left ${TICK_MS}ms linear, top ${TICK_MS}ms linear` : undefined
  return (
    <div className="grid items-start gap-x-(--g) gap-y-4 @3xl:grid-cols-[minmax(0,34rem)_minmax(0,1fr)]">
      <div className="min-w-0">
        <div
          role="img"
          aria-label={`${label} at ${clock(t)}`}
          className="relative aspect-square w-full overflow-hidden rounded-md"
        >
          {floor}
          {props.ground?.(t)}
          {marks
            .filter((m) => m.t <= t)
            .map((m) => (
              <span
                key={m.key}
                {...tipOn(m.name)}
                className={cn(
                  'absolute grid size-4 -translate-1/2 place-items-center rounded-full bg-background/80 @md:size-5',
                  m.look,
                  t - m.t > 2 * speed && 'opacity-35',
                )}
                style={at(m)}
              >
                <X strokeWidth={4} className="size-3/4" />
              </span>
            ))}
          {tracks.map((track, i) => {
            const place = placeAt(track, t)
            const aside = apart(i, tracks.length)
            return (
              place && (
                <span
                  key={track.key}
                  {...tipOn(track.name)}
                  className={cn(
                    'absolute grid size-6 -translate-1/2 place-items-center overflow-hidden rounded-full border-2 bg-background @md:size-8 [&_img]:scale-115',
                    track.look,
                  )}
                  style={{
                    ...at({ u: place.u + aside.u, v: place.v + aside.v }),
                    transition: move,
                  }}
                >
                  {track.picture}
                </span>
              )
            )
          })}
        </div>
        <div className="mt-3 flex items-center gap-1.5">
          <Button
            size="icon"
            className="shrink-0"
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={press}
          >
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="shrink-0"
            aria-label={`Previous ${markName}`}
            disabled={!before}
            onClick={() => before && jump(before.t)}
          >
            <SkipBack className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="shrink-0"
            aria-label={`Next ${markName}`}
            disabled={!after}
            onClick={() => after && jump(after.t)}
          >
            <SkipForward className="size-4" />
          </Button>
          <Slider
            label={`Time, ${clock(t)}`}
            min={0}
            max={length}
            step={step}
            value={[t]}
            onValueChange={([to]) => jump(to)}
            className="mx-2"
          />
          <span className="shrink-0 text-label text-muted-foreground tabular-nums">
            <span className="text-foreground">{clock(t)}</span> / {clock(length)}
          </span>
        </div>
      </div>
      {props.children?.(t)}
    </div>
  )
}
