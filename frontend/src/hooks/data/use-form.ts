import { useHistory } from '@/api/generated'
import { ok } from '@/lib/query/api'

export function useForm(team: string | undefined, window?: string) {
  const found = useHistory(team ?? '', { window }, { query: { enabled: !!team } })
  const matches = ok(found.data)?.matches ?? []
  return matches
    .toReversed()
    .flatMap((m) => m.games.map((g) => g.won))
    .filter((won) => won !== null)
}
