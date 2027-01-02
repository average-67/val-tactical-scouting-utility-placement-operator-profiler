import { Check } from 'lucide-react'
import { GoLink } from '@/components/shared/layout/go'
import { useTeamList } from '@/hooks/data/use-teams'
import { PLAN } from '@/lib/game/guide'
import type { Go } from '@/lib/nav/go'
import { chooseTarget } from '@/lib/nav/nav'
import { cn } from '@/lib/utils'
import { useUs } from './use-us'

type GuideStepsProps = { team?: string; go?: Go }

export function GuideSteps({ team, go }: GuideStepsProps) {
  const { name } = useTeamList()
  const at = team ? 1 : 0
  const steps: { title: string; text: string; go?: Go }[] = [
    team
      ? { title: name(team), text: 'The team you scout. Press to change it.', go: chooseTarget() }
      : { title: 'Choose the team to scout', text: 'The one you want to know better.' },
    { title: 'Choose the next opponent', text: 'Your own team, or any other.', go },
    PLAN,
  ]
  return (
    <ol aria-label="How it works" className="mt-(--g) grid gap-3 md:grid-cols-3">
      {steps.map((step, i) => (
        <li
          key={i}
          aria-current={i === at ? 'step' : undefined}
          className={cn(
            'relative flex items-center gap-4 rounded-lg border bg-card px-4 py-3',
            i === at ? 'glows border-brand' : 'border-border',
            step.go && 'row-live',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'grid size-9 shrink-0 place-items-center rounded-md font-label text-section font-bold',
              i === at ? 'bg-brand text-primary-foreground' : 'bg-raised text-muted-foreground',
            )}
          >
            {i < at ? <Check className="size-5 text-accent-text" /> : i + 1}
          </span>
          <span>
            <span className="block font-semibold">
              <GoLink go={step.go} whole>
                {step.title}
              </GoLink>
            </span>
            <span className="block text-label text-muted-foreground">{step.text}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

type NextStepProps = { team: string; window: string }

export function NextStep({ team, window }: NextStepProps) {
  const us = useUs(team)
  const known = useTeamList().list.length > 0
  return (
    known &&
    !us && (
      <GuideSteps
        team={team}
        go={{ to: '/teams/$team/opponent', params: { team }, search: { window } }}
      />
    )
  )
}
