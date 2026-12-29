import { useMatch } from '@tanstack/react-router'
import { type ReactNode, useEffect, useState } from 'react'
import type { Scope } from '@/lib/nav/scope'
import { APP } from '@/lib/game/app'
import { TABS, tabOf, USES } from '@/lib/nav/nav'
import { useCarriedSearch } from '@/hooks/use-carried-search'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import { errorOf } from '@/lib/query/api'
import { ErrorNotice } from '@/components/errors/error-notice'
import { PageFilters } from '@/components/filters/page-filters'
import type { FilterKey } from '@/components/filters/page-filters'
import { Heading } from './heading'
import { HeadArt } from './head-art'
import { lastHeading, lastTeam, rememberTeam } from './heading-state'
import { ScopeLines } from './scope-lines'
import { TeamKpis } from './team-kpis'
import { useScouting } from '@/hooks/use-teams'
import { Skeleton } from '@/components/ui/skeleton'
import { mapTitle } from '@/lib/text/format'
import { GoLink } from '@/components/shared/go'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { HeadWinter } from '@/components/app/winter/scenes'

type PageHeadProps = {
  scope?: Scope
  /** The page counts only maps with round detail: say how many of the played ones have it. */
  detail?: boolean
  children?: ReactNode
  filters?: FilterKey[]
  title?: string
  sub?: ReactNode
  map?: string
  scrim?: boolean
}

export function PageHead({
  scope,
  detail,
  children,
  filters,
  title,
  sub,
  map,
  scrim,
}: PageHeadProps) {
  const { slug, team, window } = useScouting()
  const path: string = useMatch({ strict: false }).fullPath
  const tab = TABS.find((t) => t.to === path.replace(/(.)\/$/, '$1'))
  const [shownBefore] = useState(() => lastHeading() !== undefined)
  const [sameTeam] = useState(() => !!slug && lastTeam() === slug)
  useEffect(() => rememberTeam(slug), [slug])
  const teamIn = sameTeam ? '' : 'head-sub '
  const scouted = !!slug
  const start = !slug || tabOf(path) === 'start'
  const name = team?.name ?? slug
  const heading = title ?? tab?.label ?? ''
  const tabUses = USES[tabOf(path) ?? 'economy']
  const vs = useCarriedSearch(slug, true).vs
  const vsName = useTeamList().name
  const links = useLinks()
  return (
    <>
      <title>
        {[heading, scouted && !heading.includes(name!) && name, APP.name]
          .filter(Boolean)
          .join(' | ')}
      </title>
      <div data-page-head className="relative">
        <Card
          data-head={shownBefore ? 'still' : ''}
          className={`${shownBefore ? 'in ' : ''}relative flex overflow-hidden px-(--g) ${start ? 'py-(--g) lg:min-h-[188px]' : 'py-5'}`}
        >
          <HeadArt />
          <div
            className={
              scrim
                ? 'relative w-fit max-w-full self-start rounded-md bg-card/85 p-3 -m-3'
                : 'pointer-events-none relative flex w-full flex-wrap items-center justify-between gap-x-8 gap-y-5 [&_:is(span,dl)]:pointer-events-auto'
            }
          >
            <div className="min-w-0 flex-[1_1_22rem] self-start">
              {scouted && (
                <p
                  className={`${teamIn}mb-2.5 ml-1.5 font-label text-[length:calc(13px*var(--fs,1))] font-medium text-muted-foreground [--hd:120ms]`}
                >
                  <span className="-mx-1 rounded-sm bg-card/90 box-decoration-clone px-1 py-0.5">
                    <span className="text-brand">{'{'}</span>{' '}
                    <GoLink go={tabOf(path) === 'start' ? undefined : links.team(slug)}>
                      {name}
                    </GoLink>
                    {team?.competition && `, ${team.competition}`}
                    {map && ' · '}
                    {map && <GoLink go={links.map(map)}>{mapTitle(map)}</GoLink>}
                    {tabUses.vs && vs && ' · vs '}
                    {tabUses.vs && vs && <GoLink go={links.team(vs)}>{vsName(vs)}</GoLink>}{' '}
                    <span className="text-brand">{'}'}</span>
                  </span>
                </p>
              )}
              <h1
                className={cn(
                  'text-[length:calc(35px*var(--fs,1))] leading-[0.95] font-bold break-words',
                  start && 'lg:text-[length:calc(56px*var(--fs,1))]',
                )}
              >
                <Heading key={heading} text={heading} />
              </h1>
              {sub && (
                <p className="head-sub mt-2.5 max-w-[65ch] text-foreground/90">
                  <span className="-mx-1 rounded-sm bg-card/90 box-decoration-clone px-1 py-0.5">
                    {sub}
                  </span>
                </p>
              )}
              {detail && <ScopeLines window={scope?.window ?? window} map={map} />}
            </div>
            {slug && !scrim && start && (
              <TeamKpis team={slug} window={scope?.window ?? window} map={map} still={sameTeam} />
            )}
          </div>
        </Card>
        <HeadWinter />
      </div>
      {filters && <PageFilters keys={filters} map={map} scope={scope} actions={children} />}
      {children && !filters && (
        <div className="no-print mt-(--g) flex flex-wrap items-center gap-2">{children}</div>
      )}
    </>
  )
}

type StatusProps = {
  pending: boolean
  res?: { status: number; data: unknown }
}

export function Status({ pending, res }: StatusProps) {
  if (pending)
    return (
      // the shape of the page to come: its answer, and two tiles beside it
      <div
        role="status"
        aria-label="Loading"
        className="late-in mt-(--g) grid gap-(--g) xl:grid-cols-12"
      >
        <Skeleton className="h-[26rem] xl:col-span-8 xl:row-span-2" />
        <Skeleton className="min-h-40 xl:col-span-4" />
        <Skeleton className="min-h-40 xl:col-span-4" />
      </div>
    )
  if (res && res.status !== 200) {
    const e = errorOf(res)
    return <ErrorNotice code={e?.code} params={e?.params} />
  }
  return null
}
