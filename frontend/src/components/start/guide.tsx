import { Hero } from '@/components/shared/cards/hero'
import { useTeamList } from '@/hooks/data/use-teams'
import { ASK_MARK, PLAN } from '@/lib/game/guide'
import { cn } from '@/lib/utils'

const STEPS = [
  { title: 'Choose a team', text: 'The one you want to know better.' },
  { title: 'Choose who plays them', text: 'Your own team, or any other.' },
  PLAN,
]

export const GuideSteps = () => (
  <ol aria-label="How it works" className="mt-(--g) grid gap-3 md:grid-cols-3">
    {STEPS.map(({ title, text }, i) => (
      <li
        key={title}
        aria-current={i === 0 ? 'step' : undefined}
        className={cn(
          'flex items-center gap-4 rounded-lg border bg-card px-4 py-3',
          i === 0 ? 'glows border-brand' : 'border-border',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-md font-label text-section font-bold',
            i === 0 ? 'bg-brand text-primary-foreground' : 'bg-raised text-muted-foreground',
          )}
        >
          {i + 1}
        </span>
        <span>
          <span className="block font-semibold">{title}</span>
          <span className="block text-label text-muted-foreground">{text}</span>
        </span>
      </li>
    ))}
  </ol>
)

type AskOpponentProps = { team: string; window: string; ground?: string }

export function AskOpponent({ team, window, ground }: AskOpponentProps) {
  const { name } = useTeamList()
  return (
    <Hero
      mark={ASK_MARK}
      title="Next step"
      name={`Who plays ${name(team)}?`}
      ground={ground}
      actions={[
        {
          label: 'Choose the opponent',
          to: {
            to: '/teams/$team/opponent' as '/teams/$team',
            params: { team },
            search: { window },
          },
        },
      ]}
    >
      Then this place shows the plan for the match. {PLAN.text}
    </Hero>
  )
}
