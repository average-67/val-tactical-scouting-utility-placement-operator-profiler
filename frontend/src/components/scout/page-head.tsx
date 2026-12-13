import { useMatch } from '@tanstack/react-router'
import { type ReactNode, useEffect, useState } from 'react'
import type { ScopeOut } from '@/api/generated'
import { mapTitle } from '@/lib/format'
import { TABS } from '@/lib/nav'
import { windowLabel } from '@/lib/window'
import { ErrorNotice } from './error-screens'
import type { Choice } from './filter-panel'
import { Horizon } from './horizon'
import { PageFilters, sameCut } from './page-filters'
import type { FilterKey } from './page-filters'
import { useTeamDialog } from './team-picker'
import { useScouting } from './use-teams'

const ART = 'url(/val/splash-ascent.webp)'
const FADE = 'linear-gradient(90deg, transparent 10%, black 70%)'

let lastHeading: string | undefined

function Heading({ text }: { text?: string }) {
  const [slide] = useState(() => lastHeading !== undefined && lastHeading !== text)
  useEffect(() => {
    lastHeading = text
  }, [text])
  return <span className={slide ? 'title-in inline-block' : undefined}>{text}</span>
}

export function PageHead({ games, scope, children, filters, abilities, required, labels, title, art = true, yours }: { games?: number; scope?: ScopeOut; children?: ReactNode; filters?: FilterKey[]; abilities?: Choice[]; required?: FilterKey[]; labels?: Partial<Record<FilterKey, string>>; title?: string; art?: boolean; yours?: boolean }) {
  const { search, f, team, window } = useScouting()
  const { teams } = useTeamDialog()
  const path: string = useMatch({ strict: false }).fullPath
  const tab = TABS.find((t) => t.to === path)
  const [shownBefore] = useState(() => lastHeading !== undefined)
  const scouted = !!search.team
  const name = team?.name ?? search.team
  const used = sameCut(f, scope?.window, window) ? window : (scope?.window ?? window)
  const count = games ?? scope?.maps
  const against = scope?.opponent ? (teams.find((t) => t.slug === scope.opponent)?.name ?? scope.opponent) : undefined
  const kpis = team ? [...(team.series.hidden || team.series.n === 0 ? [] : [{ label: 'Series won', x: team.series.x, n: team.series.n }]), { label: 'Maps won', x: team.wins, n: team.games }] : []
  return (
    <>
    <div className={`${shownBefore ? 'in ' : ''}relative overflow-hidden rounded-lg border border-border bg-card px-4 pt-5 pb-12 md:px-8 md:pt-[30px] lg:pb-18`}>
      {art && <div aria-hidden className="pointer-events-none absolute inset-0 bg-cover opacity-28 print:hidden" style={{ backgroundImage: ART, backgroundPosition: 'center 22%', maskImage: FADE, WebkitMaskImage: FADE }} />}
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
              {[title ? undefined : name, windowLabel(used, f), count === undefined ? undefined : `${count} maps`, against ? `against ${against}` : undefined, scope?.map ? mapTitle(scope.map) : undefined].filter(Boolean).join(', ')}
            </p>
          )}
        </div>
        {((scouted && kpis.length > 0) || children) && (
          <div className="flex flex-col items-start gap-3 lg:items-end">
            {scouted && kpis.length > 0 && (
              <dl className="flex rounded-md bg-raised py-3.5">
                {kpis.map((k) => (
                  <div key={k.label} className="flex flex-col-reverse border-l border-border px-3 first:border-0 md:px-[22px]">
                    <dt className="mt-1.5 font-label text-[11px] font-medium text-faint">{k.label}</dt>
                    <dd className="font-label text-[34px] leading-none font-bold tracking-[-0.02em]">
                      {k.x}
                      <span className="text-base font-medium text-faint">/{k.n}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
          </div>
        )}
      </div>
    </div>
    {filters && <PageFilters keys={filters} abilities={abilities} required={required} labels={labels} games={games} scope={scope} yours={yours} />}
    </>
  )
}

/** The `scope` echo of a successful team answer, for the page head and the filter bar. */
export const scopeOf = (res?: { status: number; data: unknown }) => (res?.status === 200 ? (res.data as { scope?: ScopeOut }).scope : undefined)

/** Loading and error in one place, from the API's ErrorOut codes and params; `res` is the query's data (status and body). */
export function Status({ pending, res }: { pending: boolean; res?: { status: number; data: unknown } }) {
  if (pending) return <div role="status" className="late-in mt-4 h-[520px] animate-pulse rounded-lg bg-track" aria-label="Loading" />
  if (res && res.status !== 200) {
    const e = res.data as { code?: string; params?: Record<string, string | number> }
    return <ErrorNotice code={e.code} params={e.params} />
  }
  return null
}
