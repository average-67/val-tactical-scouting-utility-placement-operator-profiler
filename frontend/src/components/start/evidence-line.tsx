import type { OverviewOut } from '@/api/generated'

type EvidenceLineProps = { o?: OverviewOut }

// What the page counts: the maps and rounds behind every number below.
export function EvidenceLine({ o }: EvidenceLineProps) {
  if (!o) return null
  return (
    <p className="mt-4 text-label text-muted-foreground">
      Behind this page: {o.maps_played} maps and {o.rounds} rounds.
    </p>
  )
}
