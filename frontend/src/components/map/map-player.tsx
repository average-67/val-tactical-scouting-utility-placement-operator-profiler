import { type ReactNode, useEffect, useState } from 'react'
import { stillMotion } from '@/lib/app/motion/motion'
import { tipOn } from '@/lib/app/tips/tips'
import { useReplayStore } from '@/lib/map/replay-store'
import { clock } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { EventRail } from './event-rail'
import { KillFeed } from './kill-feed'
import {
  apart,
  at,
  jumpTo,
  nextEvent,
  PATHS,
  placeAt,
  previousEvent,
  type ReplayEvent,
  type ReplayLayer,
  type TeamSide,
  type Track,
  trailsOf,
} from './replay'
import { TeamColumn } from './team-column'
import { Layers, Transport } from './transport'

const TICK_MS = 150
const STILL_MS = 900
const TRAIL = 2
const RING_FOR = 1.5

type MapPlayerProps = {
  label: string
  floor: ReactNode
  length: number
  start?: number
  speed: number
  step: number
  tracks: Track[]
  events: ReplayEvent[]
  layers: ReplayLayer[]
  rows: readonly [string, string]
  teams: (t: number) => readonly [TeamSide, TeamSide]
  ground?: (t: number, on: (layer: string) => boolean) => ReactNode
  next?: { label: string; go: () => void }
  legend?: (on: (layer: string) => boolean) => ReactNode
}

export function MapPlayer(props: MapPlayerProps) {
  const { label, floor, length, speed, step, tracks, layers, next } = props
  const { speed: times, resume, off, setResume, toggle } = useReplayStore()
  const [on, setPlaying] = useState(resume)
  const [t, setT] = useState(resume ? 0 : (props.start ?? 0))
  const [follow, setFollow] = useState<string>()
  const playing = on && t < length
  const rate = speed * Number(times)
  useEffect(() => {
    if (!playing) return
    const every = stillMotion() ? STILL_MS : TICK_MS
    const id = setInterval(
      () => setT((now) => Math.min(length, now + (rate * every) / 1000)),
      every,
    )
    return () => clearInterval(id)
  }, [playing, length, rate])
  useEffect(() => setResume(false), [setResume])
  const carryOn = () => {
    setResume(on)
    next?.go()
  }
  const over = on && t >= length && !!next
  const go = next?.go
  useEffect(() => {
    if (!over) return
    setResume(true)
    go?.()
  }, [over, go, setResume])
  const shown = (layer: string) => !off.includes(layer)
  const events = props.events.filter((e) => shown(e.layer))
  const before = previousEvent(events, t, speed, playing ? rate : 0)
  const after = nextEvent(events, t, speed)
  const press = () => {
    if (t >= length) setT(0)
    setPlaying(!playing)
  }
  const seek = (to: number) => {
    setPlaying(false)
    setT(to)
  }
  const pick = (e: ReplayEvent) => {
    setT(jumpTo(e.t, speed))
    setPlaying(true)
  }
  const followed = (key: string) => setFollow(follow === key ? undefined : key)
  const move = playing ? `left ${TICK_MS}ms linear, top ${TICK_MS}ms linear` : undefined
  const trails = tracks.filter((track) => track.key === follow || shown(PATHS))
  const [ours, theirs] = props.teams(t)
  return (
    <div className="grid items-start gap-4 [--map:min(40rem,max(20rem,100dvh_-_var(--around,21.25rem)))] @2xl:grid-cols-2 @min-[60rem]:grid-cols-[minmax(0,1fr)_minmax(0,var(--map))_minmax(0,1fr)] @min-[60rem]:grid-rows-[auto_1fr]">
      <div className="mx-auto grid w-full max-w-(--map) min-w-0 gap-3 @2xl:col-span-2 @min-[60rem]:col-span-1 @min-[60rem]:col-start-2 @min-[60rem]:row-span-2 @min-[60rem]:row-start-1">
        <div
          role="img"
          aria-label={`${label} at ${clock(t)}`}
          className="relative isolate aspect-square w-full overflow-hidden rounded-md"
        >
          {floor}
          {props.ground?.(t, shown)}
          <svg
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 size-full fill-none"
          >
            {trails.flatMap((track) =>
              trailsOf(track, track.key === follow ? 0 : t - rate * TRAIL, t).map((trail) => (
                <polyline
                  key={`${track.key}${trail[0]!.t}`}
                  points={trail.map((p) => `${p.u},${p.v}`).join(' ')}
                  stroke="currentColor"
                  strokeWidth={track.key === follow ? 2.5 : 1.5}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  className={cn(track.ink, track.key !== follow && 'opacity-60')}
                />
              )),
            )}
          </svg>
          {tracks.map((track, i) => {
            const place = placeAt(track, t)
            const aside = apart(i, tracks.length)
            const ring = track.rings?.some((r) => t >= r && t - r < rate * RING_FOR)
            return (
              place && (
                <span
                  key={track.key}
                  {...tipOn(track.name)}
                  className={cn(
                    'absolute grid size-6 -translate-1/2 place-items-center rounded-full border-2 bg-background @md:size-8',
                    track.look,
                    follow && follow !== track.key && 'opacity-30',
                    ring && 'ring-2 ring-gold ring-offset-2 ring-offset-background',
                  )}
                  style={{
                    ...at({ u: place.u + aside.u, v: place.v + aside.v }),
                    transition: move,
                  }}
                >
                  <span className="grid size-full place-items-center overflow-hidden rounded-full [&_img]:scale-115">
                    {track.picture}
                  </span>
                </span>
              )
            )
          })}
        </div>
        <Transport
          playing={playing}
          onPlay={press}
          before={before && (() => pick(before))}
          after={after && (() => pick(after))}
          next={next && { label: next.label, go: carryOn }}
          clock={[t, length]}
        />
        <EventRail
          t={t}
          length={length}
          step={step}
          events={events}
          rows={props.rows}
          onSeek={seek}
          onPick={pick}
        />
        <Layers layers={layers} off={off} onToggle={toggle} />
        {props.legend?.(shown)}
      </div>
      <div className="min-w-0 @2xl:col-span-2 @min-[60rem]:col-span-1 @min-[60rem]:col-start-1 @min-[60rem]:row-start-2">
        <KillFeed events={events} t={t} onPick={pick} />
      </div>
      <div className="min-w-0 @min-[60rem]:max-h-[calc(100dvh_-_8rem)] @min-[60rem]:overflow-y-auto @min-[60rem]:col-start-1 @min-[60rem]:row-start-1">
        <TeamColumn side={ours} follow={follow} onFollow={followed} />
      </div>
      <div className="min-w-0 @min-[60rem]:max-h-[calc(100dvh_-_8rem)] @min-[60rem]:overflow-y-auto @min-[60rem]:col-start-3 @min-[60rem]:row-start-1">
        <TeamColumn side={theirs} follow={follow} onFollow={followed} />
      </div>
    </div>
  )
}
