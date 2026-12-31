import { Button } from '@/components/ui/button'
import type { Calls } from '@/hooks/use-calls'

const BIG = 'h-12 w-64 max-w-full justify-center text-lg font-bold'

type CallBarProps = {
  calls: Omit<Calls, 'turn'>
  /** on the button while nothing is chosen */
  ask: string
  /** the chosen one as people write it */
  name?: string
}

/** Under a step: call it, then go on; or see the whole series without a guess. */
export function CallBar({ calls, ask, name }: CallBarProps) {
  const { said, chosen } = calls
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {said ? (
        <Button key="next" autoFocus size="touch" onClick={calls.next} className={BIG}>
          {calls.no === calls.of ? 'See the whole series' : 'Next step'}
        </Button>
      ) : (
        <>
          <Button
            key="call"
            size="touch"
            disabled={!chosen}
            onClick={() => calls.call()}
            className={BIG}
          >
            {chosen ? `Call ${name ?? chosen}` : ask}
          </Button>
          <Button size="touch" variant="outline" onClick={calls.showAll} className="h-12">
            Just show me
          </Button>
        </>
      )}
    </div>
  )
}

type StepMarksProps = {
  calls: Pick<Calls, 'no' | 'of'> & { calls: ({ you: boolean } | undefined)[] }
}

/** One mark for each step: called right, called wrong, now, still to come. */
export const StepMarks = ({ calls }: StepMarksProps) => (
  <div className="flex items-center gap-3">
    <ol aria-hidden className="flex h-2 min-w-0 flex-1 gap-1">
      {calls.calls.map((c, i) => (
        <li
          key={i}
          data-mark={c ? (c.you ? 'right' : 'wrong') : i === calls.no - 1 ? 'now' : undefined}
          className="flex-1 rounded-full bg-foreground/15 transition-colors data-[mark=now]:bg-foreground data-[mark=right]:bg-positive data-[mark=wrong]:bg-negative"
        />
      ))}
    </ol>
    <p className="text-label text-muted-foreground tabular-nums">
      {calls.no > calls.of ? `All ${calls.of} steps` : `Call ${calls.no}/${calls.of}`}
    </p>
  </div>
)
