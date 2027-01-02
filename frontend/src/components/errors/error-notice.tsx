import { useQueryClient } from '@tanstack/react-query'
import { useMatch, useNavigate } from '@tanstack/react-router'
import { capitalise } from '@/lib/text/format'
import { CODES, CUTS, ErrorFix, REASONS } from './error-copy'
import { StartLink } from './not-found'
import { usePageSearch, useTeamList } from '@/hooks/data/use-teams'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ALL_GAMES } from '@/lib/nav/window'

export type ErrorNoticeProps = {
  code?: string
  params?: Record<string, string | number>
}

function cutsOf({ code, params }: ErrorNoticeProps, search: Record<string, unknown>) {
  const named =
    code === 'invalid_opponent'
      ? params?.team !== undefined
        ? [{ ...CUTS[0], value: String(params.team) }]
        : []
      : CUTS.flatMap((c) => {
          const value = params?.[c.param]
          return value === undefined ? [] : [{ ...c, value: String(value) }]
        })
  const windowAtFault = code === 'no_round_detail' && !!search.window && search.window !== ALL_GAMES
  return (windowAtFault ? [] : named).flatMap((c) => {
    const key =
      c.key.find((k) => String(search[k]) === c.value) ?? c.key.find((k) => search[k] !== undefined)
    return key ? [{ ...c, key }] : []
  })
}

export function ErrorNotice({ code, params }: ErrorNoticeProps) {
  const known = code ? CODES[code] : undefined
  const { text, fix } = known ?? {
    text: 'Could not load this page. Try again.',
    fix: ErrorFix.retry,
  }
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const search: Record<string, unknown> = usePageSearch()
  const { name: teamName } = useTeamList()
  const go = (next: Record<string, unknown>) => navigate({ to: '.', search: next })
  const cuts = cutsOf({ code, params }, search)
  const onMatchup = useMatch({ from: '/teams/$team/matchup', shouldThrow: false })
  const onReport = useMatch({ from: '/teams/$team/report', shouldThrow: false })
  const versus = !!onMatchup || !!onReport
  const shown = (c: (typeof cuts)[number]) =>
    `${c.param === 'opponent' && versus ? 'Opponent' : c.label}: ${c.team ? teamName(c.value) : capitalise(c.value)}`
  const reason = typeof params?.reason === 'string' ? REASONS[params.reason] : undefined
  const cutNamed = cuts.length > 0 && fix === ErrorFix.wider && code !== 'no_round_detail'
  const why =
    code === 'invalid_opponent' && reason
      ? `${cuts[0] ? teamName(cuts[0].value) : 'This team'}: ${reason}`
      : cutNamed
        ? `No games for ${cuts.map(shown).join(', ')}.`
        : undefined
  const generic = !(code === 'invalid_opponent' && cuts.length > 0) && !cutNamed
  return (
    <Card role="alert" className="mx-auto mt-16 w-full max-w-xl p-(--g)">
      <p className="text-foreground">{why ?? text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {cuts.map((c) => (
          <Button key={c.key} size="touch" onClick={() => go({ ...search, [c.key]: undefined })}>
            Remove {c.team ? `${teamName(c.value)} as opponent` : shown(c)}
          </Button>
        ))}
        {fix === ErrorFix.wider && generic && (
          <Button size="touch" onClick={() => go({ ...search, window: ALL_GAMES })}>
            Show all games
          </Button>
        )}
        {fix === ErrorFix.reset && (
          <Button size="touch" onClick={() => go({})}>
            Reset filters
          </Button>
        )}
        {fix === ErrorFix.retry && (
          <Button size="touch" onClick={() => queryClient.refetchQueries({ type: 'active' })}>
            Try again
          </Button>
        )}
        {fix !== ErrorFix.retry && (
          <StartLink className={buttonVariants({ variant: 'outline', size: 'touch' })}>
            Go to Start
          </StartLink>
        )}
      </div>
    </Card>
  )
}
