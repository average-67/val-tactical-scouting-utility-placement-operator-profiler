import { useHabits } from '@/api/generated'
import { SeenMostBlock } from '@/components/habits/record-blocks'
import { ok } from '@/lib/query/api'

type SeenMostProps = { team: string; window?: string }

export function SeenMost({ team, window }: SeenMostProps) {
  const h = ok(useHabits(team, { window }).data)
  return h ? <SeenMostBlock h={h} /> : null
}
