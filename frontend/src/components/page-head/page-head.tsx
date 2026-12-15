import { useMatch } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import type { ScopeOut } from '@/api/generated'
import { mapTitle } from '@/lib/text/format'
import { TABS } from '@/lib/nav/nav'
import { sameCut } from '@/hooks/page-scope'
import { windowLabel } from '@/lib/nav/window'
import { errorOf } from '@/lib/query/api'
import { ErrorNotice } from '@/components/errors/error-notice'
import type { Choice } from '@/components/filters/filter-panel'
import { Horizon } from './horizon'
import { PageFilters } from '@/components/filters/page-filters'
import type { FilterKey } from '@/components/filters/page-filters'
import { Heading } from './heading'
import { lastHeading } from './heading-state'
import { TeamKpis } from './team-kpis'
import { useScouting, useTeamList } from '@/hooks/use-teams'

const ART = 'url(/val/map/splash-ascent.webp)'
const FADE = 'linear-gradient(90deg, transparent 10%, black 70%)'

export function PageHead({
  scope,
  children,
  filters,
  abilities,
  required,
  labels,
  title,
  art = true,
  yours,
}: {
  scope?: ScopeOut
  children?: ReactNode
  filters?: FilterKey[]
  abilities?: Choice[]
  required?: FilterKey[]
  labels?: Partial<Record<FilterKey, string>>
  title?: string
  art?: boolean
  yours?: boolean
}) {
  const { slug, f, team, window } = useScouting()
  const { name: teamName } = useTeamList()
  const path: string = useMatch({ strict: false }).fullPath
  const tab = TABS.find((t) => t.to === path.replace(/(.)\/$/, '$1'))
  const [shownBefore] = useState(() => lastHeading() !== undefined)
  const scouted = !!slug
  const name = team?.name ?? slug
  const used = sameCut(f, scope?.window, window) ? window : (scope?.window ?? window)
  const count = scope?.maps
  const against = scope?.opponent ? teamName(scope.opponent) : undefined
  return (
    <>
      <div
        className={`${shownBefore ? 'in ' : ''}relative overflow-hidden rounded-lg border border-border bg-card px-4 pt-5 pb-12 md:px-8 md:pt-[30px] lg:pb-18`}
      >
        {art && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-cover opacity-28 print:hidden"
            style={{
              backgroundImage: ART,
              backgroundPosition: 'center 22%',
              maskImage: FADE,
              WebkitMaskImage: FADE,
            }}
          />
        )}
        <Horizon />
        <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div className="min-w-0">
            {scouted && (
              <p className="mb-2.5 font-label text-[13px] font-medium text-muted-foreground">
                <span className="text-brand">{'{'}</span> {name}
                {team?.league && `, ${team.league}`} <span className="text-brand">{'}'}</span>
              </p>
            )}
            <h1 className="text-[35px] leading-[0.95] font-bold break-words lg:text-[56px]">
              <Heading key={title ?? tab?.label} text={title ?? tab?.label} />
            </h1>
            {scouted && (
              <p className="mt-2.5 text-muted-foreground">
                {[
                  title ? undefined : name,
                  used ? windowLabel(used) : undefined,
                  count === undefined ? undefined : `${count} maps`,
                  against ? `against ${against}` : undefined,
                  scope?.map ? mapTitle(scope.map) : undefined,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            )}
          </div>
          {((scouted && team) || children) && (
            <div className="flex flex-col items-start gap-3 lg:items-end">
              {scouted && team && <TeamKpis team={team} />}
              {children && (
                <div className="no-print flex flex-wrap items-center gap-2">{children}</div>
              )}
            </div>
          )}
        </div>
      </div>
      {filters && (
        <PageFilters
          keys={filters}
          abilities={abilities}
          required={required}
          labels={labels}
          scope={scope}
          yours={yours}
        />
      )}
    </>
  )
}

export const scopeOf = (res?: { status: number; data: unknown }) =>
  res?.status === 200 ? (res.data as { scope?: ScopeOut }).scope : undefined

export function Status({
  pending,
  res,
}: {
  pending: boolean
  res?: { status: number; data: unknown }
}) {
  if (pending)
    return (
      <div
        role="status"
        className="late-in mt-4 h-[520px] animate-pulse rounded-lg bg-track"
        aria-label="Loading"
      />
    )
  if (res && res.status !== 200) {
    const e = errorOf(res)
    return <ErrorNotice code={e?.code} params={e?.params} />
  }
  return null
}
