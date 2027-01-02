import type { ReactNode } from 'react'
import { tipOn } from '@/lib/app/tips/tips'
import { clock } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import type { ReplayEvent } from './replay'

const SHOWN = 5

export const Face = ({ look, children }: { look: string; children: ReactNode }) => (
  <span
    className={cn(
      'grid size-8 shrink-0 overflow-hidden rounded-full border-[0.125rem] bg-background',
      look,
    )}
  >
    <span className="col-start-1 row-start-1 grid place-items-center [&_img]:scale-115">
      {children}
    </span>
  </span>
)

type KillLineProps = {
  killer: ReactNode
  assists?: ReactNode
  by: ReactNode
  victim: ReactNode
}

export const KillLine = ({ killer, assists, by, victim }: KillLineProps) => (
  <>
    <span className="flex min-w-0 flex-1 items-center justify-end gap-1 overflow-hidden">
      {assists && <span className="flex gap-0.5 *:size-4!">{assists}</span>}
      {killer}
    </span>
    <span className="grid w-10 shrink-0 place-items-center">{by}</span>
    <span className="flex flex-1 opacity-60 grayscale">{victim}</span>
  </>
)

type FeedProps = { events: ReplayEvent[]; t: number; onPick: (e: ReplayEvent) => void }

export function KillFeed({ events, t, onPick }: FeedProps) {
  const latest = events
    .filter((e) => e.feed && e.t <= t)
    .slice(-SHOWN)
    .reverse()
  return (
    <ol aria-label="Latest events" className="grid h-56 content-start gap-1">
      {latest.map((e) => (
        <li key={e.key}>
          <button
            type="button"
            aria-label={`${clock(e.t)}: ${e.name}`}
            {...tipOn(e.name)}
            onClick={() => onPick(e)}
            className="flex h-10 w-full press items-center gap-1 rounded-md bg-raised px-2 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span className="w-10 shrink-0 text-left text-label text-muted-foreground tabular-nums">
              {clock(e.t)}
            </span>
            {e.feed}
          </button>
        </li>
      ))}
    </ol>
  )
}
