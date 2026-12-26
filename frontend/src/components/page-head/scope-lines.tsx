import type { Side } from '@/api/generated'
import type { Scope } from '@/lib/nav/scope'
import { windowLabel } from '@/lib/nav/window'
import { capitalise, sideWord } from '@/lib/text/format'

type ScopeLinesProps = { scope: Scope; side?: Side }

export function ScopeLines({ scope, side }: ScopeLinesProps) {
  const line = [
    windowLabel(scope.window),
    side && `${capitalise(sideWord(side))} only`,
    `${scope.games} ${scope.games === 1 ? 'map' : 'maps'}`,
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <p
      data-scope
      className="head-sub mt-2 w-fit max-w-[65ch] rounded-sm bg-card/90 text-label text-muted-foreground"
    >
      {line}
    </p>
  )
}
