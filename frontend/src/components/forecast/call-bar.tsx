import { Link } from '@tanstack/react-router'
import { Button, buttonVariants } from '@/components/ui/button'
import type { Calls } from '@/hooks/use-calls'
import type { Go } from '@/lib/nav/go'

const BIG = 'h-12 w-64 justify-center text-lg font-bold'

type CallBarProps = {
  calls: Omit<Calls, 'turn'>
  /** on the button while nothing is chosen */
  ask: string
  /** the chosen one as people write it */
  name?: string
  match: Go
}

/** The one button of a step: call it, go on, or start over once all are called. */
export function CallBar({ calls, ask, name, match }: CallBarProps) {
  const { open, over, chosen, score } = calls
  if (open)
    return (
      <Button
        size="touch"
        disabled={!chosen}
        onClick={() => calls.call()}
        className={`${BIG} mx-auto`}
      >
        {chosen ? `Call ${name ?? chosen}` : ask}
      </Button>
    )
  if (!over)
    return (
      <Button autoFocus size="touch" onClick={calls.next} className={`${BIG} mx-auto`}>
        Next step
      </Button>
    )
  const gap = score.you.count - score.us.count
  return (
    <div className="grid justify-items-center gap-2">
      <p className="text-section font-semibold">
        {gap > 0
          ? 'You read them better than our list.'
          : gap === 0
            ? 'Level with our list.'
            : 'Our list read them better.'}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="touch" variant="outline" onClick={calls.again}>
          Call it again
        </Button>
        <Link {...match} className={buttonVariants({ variant: 'outline', size: 'touch' })}>
          See the whole match
        </Link>
      </div>
    </div>
  )
}
