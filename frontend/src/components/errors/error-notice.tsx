import { useQueryClient } from '@tanstack/react-query'
import { useMatch, useNavigate } from '@tanstack/react-router'
import { capitalise } from '@/lib/text/format'
import { CODES, CUTS, type Fix, REASONS } from './error-copy'
import { StartLink } from './not-found'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

type ErrorNoticeProps = {
  code?: string
  params?: Record<string, string | number>
}

export function ErrorNotice({ code, params }: ErrorNoticeProps) {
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
    <Card role="alert" className="mt-10 max-w-xl shadow-1 p-5">
      <p className="text-foreground">{why ?? text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {cuts.map((c) => (
          <Button key={c.key} size="touch" onClick={() => go({ ...search, [c.key]: undefined })}>
            Remove {shown(c)}
          </Button>
        ))}
        {fix === 'wider' && generic && (
          <Button size="touch" onClick={() => go({ ...search, window: 'all' })}>
            Show all games
          </Button>
        )}
        {fix === 'reset' && (
          <Button size="touch" onClick={() => go({})}>
            Reset filters
          </Button>
        )}
        {fix === 'retry' && (
          <Button size="touch" onClick={() => queryClient.refetchQueries({ type: 'active' })}>
            Try again
          </Button>
        )}
        {fix !== 'retry' && (
          <StartLink className={buttonVariants({ variant: 'outline', size: 'touch' })}>
            Go to Start
          </StartLink>
        )}
      </div>
    </Card>
  )
}
