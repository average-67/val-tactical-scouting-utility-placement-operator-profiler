import { useMatch } from '@tanstack/react-router'
import { type ReactNode, useEffect, useState } from 'react'
import type { Side } from '@/api/generated'
import type { Scope } from '@/lib/nav/scope'
import { TABS, tabOf, USES } from '@/lib/nav/nav'
import { useCarriedSearch } from '@/components/app/sidebar-context'
import { useTeamList } from '@/hooks/use-teams'
import { errorOf } from '@/lib/query/api'
import { ErrorNotice } from '@/components/errors/error-notice'
import type { Choice, Field } from '@/components/filters/filter-panel'
import { PageFilters } from '@/components/filters/page-filters'
import type { FilterKey } from '@/components/filters/page-filters'
import { Heading } from './heading'
import { HeadArt } from './head-art'
import { lastHeading, lastTeam, rememberTeam } from './heading-state'
import { TeamKpis } from './team-kpis'
import { useScouting } from '@/hooks/use-teams'
import { Skeleton } from '@/components/ui/skeleton'
import { mapTitle } from '@/lib/text/format'
import { Card } from '@/components/ui/card'
import { HeadWinter } from '@/components/app/winter/scenes'
import { ScopeLines } from './scope-lines'

type PageHeadProps = {
  scope?: Scope
  side?: Side
  children?: ReactNode
  filters?: FilterKey[]
  abilities?: Choice[]
  extra?: Field[]
  title?: string
  sub?: ReactNode
  art?: boolean
  artMap?: string
  map?: string
  artWait?: boolean
  kpis?: boolean
  scrim?: boolean
}

export function PageHead({
  scope,
  side,
  children,
  filters,
  abilities,
  extra,
  title,
  sub,
  art = true,
  artMap,
  map,
  artWait,
  kpis,
  scrim,
}: PageHeadProps) {
  const { slug, team } = useScouting()
  const path: string = useMatch({ strict: false }).fullPath
  const tab = TABS.find((t) => t.to === path.replace(/(.)\/$/, '$1'))
  const [shownBefore] = useState(() => lastHeading() !== undefined)
  const [sameTeam] = useState(() => !!slug && lastTeam() === slug)
  useEffect(() => rememberTeam(slug), [slug])
  const teamIn = sameTeam ? '' : 'head-sub '
  const scouted = !!slug
  const name = team?.name ?? slug
  const tabUses = USES[tabOf(path) ?? 'economy']
  const vs = useCarriedSearch(slug, true).vs
  const vsName = useTeamList().name
  return (
    <>
      <div className="relative">
        <Card
          data-head={shownBefore ? 'still' : ''}
          className={`${shownBefore ? 'in ' : ''}dark-panel relative overflow-hidden p-(--g) lg:min-h-[188px]`}
        >
          {art && <HeadArt map={artMap} wait={artWait} />}
          <div
            className={
              scrim ? 'relative w-fit max-w-full rounded-md bg-card/85 p-3 -m-3' : 'relative'
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
              <h1 className="min-w-0 flex-[1_1_22rem] text-[length:calc(35px*var(--fs,1))] leading-[0.95] font-bold break-words lg:text-[length:calc(56px*var(--fs,1))]">
                <Heading key={title ?? tab?.label} text={title ?? tab?.label} />
              </h1>
              {kpis && team && scope && (
                <TeamKpis
                  team={team.slug}
                  series={team.series}
                  still={sameTeam}
                  window={scope.window}
                  map={map}
                />
              )}
            </div>
            {scouted && (
              <p
                className={`${teamIn}mt-2.5 font-label text-[length:calc(13px*var(--fs,1))] font-medium text-muted-foreground [--hd:120ms]`}
              >
                <span className="-mx-1 rounded-sm bg-card/90 box-decoration-clone px-1 py-0.5">
                  <span className="text-brand">{'{'}</span> {name}
                  {team?.competition && `, ${team.competition}`}
                  {map && ` · ${mapTitle(map)}`}
                  {tabUses.vs && vs && ` · vs ${vsName(vs)}`}{' '}
                  <span className="text-brand">{'}'}</span>
                </span>
              </p>
            )}
            {sub && (
              <p className="head-sub mt-2.5 max-w-[65ch] text-foreground/90">
                <span className="-mx-1 rounded-sm bg-card/90 box-decoration-clone px-1 py-0.5">
                  {sub}
                </span>
              </p>
            )}
            {scope && <ScopeLines scope={scope} side={side} />}
          </div>
        </Card>
        <HeadWinter />
      </div>
      {filters && (
        <PageFilters
          keys={filters}
          abilities={abilities}
          extra={extra}
          scope={scope}
          actions={children}
        />
      )}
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
    return <Skeleton role="status" className="late-in mt-4 h-[520px]" aria-label="Loading" />
  if (res && res.status !== 200) {
    const e = errorOf(res)
    return <ErrorNotice code={e?.code} params={e?.params} />
  }
  return null
}
