import { useMatch } from '@tanstack/react-router'
import { type ReactNode, useEffect, useState } from 'react'
import type { Scope } from '@/lib/nav/scope'
import { TABS } from '@/lib/nav/nav'
import { errorOf } from '@/lib/query/api'
import { ErrorNotice } from '@/components/errors/error-notice'
import type { Choice } from '@/components/filters/filter-panel'
import { Horizon } from './horizon'
import { PageFilters } from '@/components/filters/page-filters'
import type { FilterKey, FilterLabels } from '@/components/filters/page-filters'
import { Heading } from './heading'
import { HeadArt } from './head-art'
import { lastHeading, lastTeam, rememberTeam } from './heading-state'
import { TeamKpis } from './team-kpis'
import { useScouting } from '@/hooks/use-teams'
import { Skeleton } from '@/components/ui/skeleton'
import { mapTitle } from '@/lib/text/format'
import { Card } from '@/components/ui/card'

type PageHeadProps = {
  scope?: Scope
  children?: ReactNode
  filters?: FilterKey[]
  abilities?: Choice[]
  required?: FilterKey[]
  labels?: FilterLabels
  title?: string
  sub?: ReactNode
  art?: boolean
  artMap?: string
  map?: string
  artWait?: boolean
  yours?: boolean
  defaultWindow?: string
}

export function PageHead({
  scope,
  children,
  filters,
  abilities,
  required,
  labels,
  title,
  sub,
  art = true,
  artMap,
  map,
  artWait,
  yours,
  defaultWindow,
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
  return (
    <>
      <Card
        data-head
        className={`${shownBefore ? 'in ' : ''}dark-panel relative min-h-[237px] overflow-hidden px-4 pt-5 pb-12 md:px-8 md:pt-[30px] lg:min-h-[236px] lg:pb-18`}
      >
        {art && <HeadArt map={artMap} wait={artWait} />}
        <Horizon />
        <div className="relative">
          {scouted && (
            <p
              className={`${teamIn}mb-2.5 font-label text-[length:calc(13px*var(--fs,1))] font-medium text-muted-foreground [--hd:120ms]`}
            >
              <span className="text-brand">{'{'}</span> {name}
              {team?.competition && `, ${team.competition}`}
              {map && ` · ${mapTitle(map)}`} <span className="text-brand">{'}'}</span>
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
            <h1 className="min-w-0 flex-[1_1_22rem] text-[length:calc(35px*var(--fs,1))] leading-[0.95] font-bold break-words lg:text-[length:calc(56px*var(--fs,1))]">
              <Heading key={title ?? tab?.label} text={title ?? tab?.label} />
            </h1>
            {scouted && team && (
              <TeamKpis
                team={team.slug}
                series={team.series}
                still={sameTeam}
                window={scope?.window}
                map={map}
              />
            )}
          </div>
          {sub && <p className="head-sub mt-2.5 max-w-[65ch] text-muted-foreground">{sub}</p>}
        </div>
        {children && (
          <div className="head-sub no-print relative mt-5 flex flex-wrap items-center gap-2 [--hd:760ms]">
            {children}
          </div>
        )}
      </Card>
      {filters && (
        <PageFilters
          keys={filters}
          abilities={abilities}
          required={required}
          labels={labels}
          scope={scope}
          yours={yours}
          defaultWindow={defaultWindow}
        />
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
