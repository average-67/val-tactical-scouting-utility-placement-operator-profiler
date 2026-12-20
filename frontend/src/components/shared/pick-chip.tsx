import { usePick } from '@/hooks/use-pick'
import { capitalise } from '@/lib/text/format'

// "Showing: Sova  x Clear"; only when a pick is set. Clear removes `pick` and nothing else.
export function PickChip() {
  const { pick, setPick } = usePick()
  if (!pick) return null
  return (
    <p className="flex items-center gap-2 text-label">
      <span>Showing: {capitalise(pick)}</span>
      <button
        type="button"
        onClick={() => setPick()}
        className="rounded-sm text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        Clear
      </button>
    </p>
  )
}
