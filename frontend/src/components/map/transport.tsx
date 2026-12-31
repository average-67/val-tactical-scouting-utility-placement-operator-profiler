import { Pause, Play, SkipBack, SkipForward, StepForward } from 'lucide-react'
import { Seg } from '@/components/shared/layout/block'
import { Button } from '@/components/ui/button'
import { SPEEDS, useReplayStore } from '@/lib/map/replay-store'
import { clock as time } from '@/lib/text/format'
import type { ReplayLayer } from './replay'

type TransportProps = {
  playing: boolean
  onPlay: () => void
  before?: () => void
  after?: () => void
  next?: { label: string; go: () => void }
  clock: readonly [number, number]
}

export function Transport({ playing, onPlay, before, after, next, clock }: TransportProps) {
  const { speed, setSpeed } = useReplayStore()
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        size="icon"
        className="shrink-0"
        aria-label={playing ? 'Pause' : 'Play'}
        onClick={onPlay}
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="shrink-0"
        aria-label="Previous event"
        disabled={!before}
        onClick={before}
      >
        <SkipBack className="size-4" />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="shrink-0"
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
      <Seg
        label="Speed"
        value={speed}
        options={SPEEDS.map((s) => [s, `${s}x`] as const)}
        onChange={setSpeed}
      />
      <span className="ml-auto shrink-0 text-label text-muted-foreground tabular-nums">
        <span className="text-foreground">{time(clock[0])}</span> / {time(clock[1])}
      </span>
    </div>
  )
}

type LayersProps = {
  layers: ReplayLayer[]
  off: readonly string[]
  onToggle: (layer: string) => void
}

export const Layers = ({ layers, off, onToggle }: LayersProps) => (
  <div role="group" aria-label="Show on the map" className="flex flex-wrap gap-1.5">
    {layers.map((l) => (
      <button
        key={l.key}
        type="button"
        aria-pressed={!off.includes(l.key)}
        onClick={() => onToggle(l.key)}
        className="flex h-8 press items-center gap-1.5 rounded-md bg-card px-2.5 text-label focus-visible:outline-2 focus-visible:outline-ring"
      >
        {l.icon}
        {l.label}
      </button>
    ))}
  </div>
)
