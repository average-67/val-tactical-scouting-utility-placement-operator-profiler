import { Pause, Play, SkipBack, SkipForward, StepForward } from 'lucide-react'
import { Seg } from '@/components/shared/layout/block'
import { Button } from '@/components/ui/button'
import { SPEEDS, useReplayStore } from '@/lib/map/replay-store'
import { tipOn } from '@/lib/app/tips/tips'
import { clock as time } from '@/lib/text/format'
import type { ReplayLayer } from './replay'

type TransportProps = {
  playing: boolean
  onPlay: () => void
  before?: () => void
  after?: () => void
  next?: { label: string; go: () => void }
  clock: readonly [number, number]
  layers: ReplayLayer[]
}

export function Transport(props: TransportProps) {
  const { playing, onPlay, before, after, next, clock, layers } = props
  const { speed, setSpeed, off, toggle } = useReplayStore()
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 max-md:gap-y-3">
      <div className="flex gap-0.5">
        <Button size="icon" aria-label={playing ? 'Pause' : 'Play'} onClick={onPlay}>
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Previous event"
          disabled={!before}
          onClick={before}
        >
          <SkipBack className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Next event"
          disabled={!after}
          onClick={after}
        >
          <SkipForward className="size-4" />
        </Button>
        {next && (
          <Button size="icon" variant="ghost" aria-label={next.label} onClick={next.go}>
            <StepForward className="size-4" />
          </Button>
        )}
      </div>
      <Seg
        label="Speed"
        quiet
        value={speed}
        options={SPEEDS.map((s) => [s, `${s}x`] as const)}
        onChange={setSpeed}
      />
      <div role="group" aria-label="Show on the map" className="flex gap-1">
        {layers.map((l) => (
          <button
            key={l.key}
            type="button"
            aria-label={l.label}
            aria-pressed={!off.includes(l.key)}
            {...tipOn(l.label)}
            onClick={() => toggle(l.key)}
            className="press tap grid size-8 place-items-center rounded-md bg-card focus-visible:outline-2 focus-visible:outline-ring"
          >
            {l.icon}
          </button>
        ))}
      </div>
      <span className="text-label text-muted-foreground tabular-nums">
        <span className="text-foreground">{time(clock[0])}</span> / {time(clock[1])}
      </span>
    </div>
  )
}
