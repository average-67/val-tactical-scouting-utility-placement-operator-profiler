import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { GoLink } from '@/components/shared/layout/go'
import { TeamBadge } from '@/components/teams/team-badge'
import { useLikely } from '@/hooks/data/use-likely'
import { useTeamList, useTeamOption } from '@/hooks/data/use-teams'
import { rememberMyTeam } from '@/lib/nav/carry'
import { type Go, staysInTab } from '@/lib/nav/go'
import { chooseTarget, teamTarget } from '@/lib/nav/nav'
import { cn } from '@/lib/utils'
import { useUs } from './use-us'

const PLATE = 'flex min-h-20 min-w-0 items-center gap-4 rounded-md p-3'
const SHOWN = 4
const EMPTY = 'border border-dashed border-foreground/25'

type SideProps = { slug?: string; label: string; waits?: boolean; go?: Go }

function Side({ slug, label, waits, go }: SideProps) {
  const team = useTeamOption(slug)
  return (
    <div className={cn('relative', PLATE, !team && EMPTY, waits && 'glows', go && 'row-live')}>
      {team ? (
        <TeamBadge slug={team.slug} tag={team.tag} className="size-14" />
      ) : (
        <span
          aria-hidden
          className={cn(
            'grid size-14 shrink-0 place-items-center font-label text-answer font-bold',
            waits ? 'text-accent-text' : 'text-faint',
          )}
        >
          ?
        </span>
      )}
      <span className="min-w-0">
        <span className="block text-section leading-6 font-semibold break-words">
          <GoLink go={go} whole label={team && `Change ${team.name}`}>
            {team?.name ?? label}
          </GoLink>
        </span>
        {team && <span className="block text-label text-muted-foreground">{team.group}</span>}
      </span>
    </div>
  )
}

const Against = () => (
  <span className="self-center justify-self-center font-heading text-section font-bold text-muted-foreground">
    vs
  </span>
)

type FirstPickProps = { pointed?: string }

export const FirstPick = ({ pointed }: FirstPickProps) => (
  <Card className="mt-(--g) grid grid-cols-[1fr_auto_1fr] gap-6 p-4 max-md:hidden">
    <Side slug={pointed} label="The team to scout" waits />
    <Against />
    <Side label="Who they play next" />
  </Card>
)

type NextPickProps = {
  team: string
  linkOf: (slug: string) => Go
  more?: Go
  off?: (slug: string) => string | undefined
}

export function NextPick({ team, linkOf, more, off }: NextPickProps) {
  const likely = useLikely(team)
    .filter((t) => !off?.(t.slug))
    .slice(0, SHOWN)
  return (
    <Card className="mt-(--g) grid gap-3 p-4 lg:grid-cols-[minmax(13rem,1fr)_auto_minmax(0,4fr)] lg:gap-6">
      <Side slug={team} label={team} go={chooseTarget()} />
      <Against />
      <section aria-label="Likely next opponents" className="glows grid gap-2 rounded-md p-3">
        <p className="flex flex-wrap items-baseline justify-between gap-x-4 px-1">
          <span className="font-semibold">Who do they play next?</span>
          {more && (
            <Link {...more} className="text-label text-accent-text">
              All teams <ArrowRight aria-hidden className="inline size-3.5" />
            </Link>
          )}
        </p>
        <ul className="grid min-h-16 grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-2">
          {likely.map(({ slug, name, tag, why }) => (
            <li key={slug}>
              <Link
                {...linkOf(slug)}
                className="tap flex h-full items-center gap-3 rounded-md bg-raised p-3 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
              >
                <TeamBadge slug={slug} tag={tag} className="size-10" />
                <span className="min-w-0">
                  <span className="block leading-5 font-semibold break-words">{name}</span>
                  <span className="block text-caption text-muted-foreground">{why}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Card>
  )
}

type NextStepProps = { team: string; window: string }

export function NextStep({ team, window }: NextStepProps) {
  const us = useUs(team)
  const known = useTeamList().list.length > 0
  const linkOf = (vs: string): Go => ({
    ...teamTarget(team, undefined, { window, vs }),
    onClick: (e) => staysInTab(e) && rememberMyTeam(vs),
  })
  return (
    known &&
    !us && (
      <NextPick
        team={team}
        linkOf={linkOf}
        more={{ to: '/teams/$team/opponent', params: { team }, search: { window } }}
      />
    )
  )
}
