import type { Player } from '@/api/generated'
import { useTeamList } from '@/hooks/data/use-teams'
import { unitCount } from '@/lib/text/units'
import { joined } from '@/lib/text/joined'

const TEAMS = 3

type PastLineProps = { p: Player; unit: string }

export function PastLine({ p, unit }: PastLineProps) {
  const { name } = useTeamList()
  const teams = p.before_teams?.slice(0, TEAMS).map(name) ?? []
  return (
    <p className="mb-3 text-label text-muted-foreground">
      {unitCount(p.played.count, unit)} here, {p.before?.[0]?.games.total} before with{' '}
      {joined(teams)}.
    </p>
  )
}
