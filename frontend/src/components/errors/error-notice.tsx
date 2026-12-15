import { useQueryClient } from '@tanstack/react-query'
import { useMatch, useNavigate } from '@tanstack/react-router'
import { capitalise } from '@/lib/text/format'
import { button, CODES, CUTS, type Fix, primary, REASONS } from './error-copy'
import { StartLink } from './not-found'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'

export function ErrorNotice({
  code,
  params,
}: {
  code?: string
  params?: Record<string, string | number>
}) {
  const known = code ? CODES[code] : undefined
  const { text, fix } = known ?? {
    text: 'Could not load this page. Try again.',
    fix: 'retry' as Fix,
  }
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const search = usePageSearch() as Record<string, unknown>
  const { name: teamName } = useTeamList()
  const go = (next: Record<string, unknown>) => navigate({ to: '.', search: next })
  const named =
    code === 'invalid_opponent'
      ? params?.team !== undefined
        ? [{ ...CUTS[0], value: String(params.team) }]
        : []
      : CUTS.filter((c) => params?.[c.param] !== undefined).map((c) => ({
          ...c,
          value: String(params![c.param]),
        }))
  const cuts = named.flatMap((c) => {
    const key =
      c.key.find((k) => String(search[k]) === c.value) ?? c.key.find((k) => search[k] !== undefined)
    return key ? [{ ...c, key }] : []
  })
  const onMatchup = useMatch({ from: '/teams/$team/matchup', shouldThrow: false })
  const onReport = useMatch({ from: '/teams/$team/report', shouldThrow: false })
  const versus = !!onMatchup || !!onReport
  const shown = (c: (typeof cuts)[number]) =>
    `${c.param === 'opponent' && versus ? 'Your team' : c.label}: ${c.team ? teamName(c.value) : capitalise(c.value)}`
  const reason = typeof params?.reason === 'string' ? REASONS[params.reason] : undefined
  const why =
    code === 'invalid_opponent' && reason
      ? `${cuts[0] ? teamName(cuts[0].value) : 'This team'}: ${reason}`
      : cuts.length > 0 && fix === 'wider'
        ? `No games for ${cuts.map(shown).join(', ')}.`
        : undefined
  const generic =
    !(code === 'invalid_opponent' && cuts.length > 0) && !(fix === 'wider' && cuts.length > 0)
  return (
    <div
      role="alert"
      className="mt-10 max-w-xl rounded-lg border border-border bg-card shadow-1 p-5"
    >
      <p className="text-foreground">{why ?? text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {cuts.map((c) => (
          <button
            key={c.key}
            type="button"
            className={primary}
            onClick={() => go({ ...search, [c.key]: undefined })}
          >
            Remove {shown(c)}
          </button>
        ))}
        {fix === 'wider' && generic && (
          <button
            type="button"
            className={primary}
            onClick={() => go({ ...search, window: 'all' })}
          >
            Show all games
          </button>
        )}
        {fix === 'reset' && (
          <button type="button" className={primary} onClick={() => go({})}>
            Reset filters
          </button>
        )}
        {fix === 'retry' && (
          <button
            type="button"
            className={primary}
            onClick={() => queryClient.refetchQueries({ type: 'active' })}
          >
            Try again
          </button>
        )}
        {fix !== 'retry' && <StartLink className={button}>Go to Start</StartLink>}
      </div>
    </div>
  )
}
