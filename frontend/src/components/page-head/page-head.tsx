import { useMatch } from '@tanstack/react-router'
import { type ReactNode, useEffect, useState } from 'react'
import { TABS, tabOf, USES } from '@/lib/nav/nav'
import { useCarriedSearch } from '@/hooks/address/use-carried-search'
import { useLinks } from '@/hooks/address/use-links'
import { useTeamList } from '@/hooks/data/use-teams'
import { errorOf } from '@/lib/query/api'
import { ErrorNotice } from '@/components/errors/error-notice'
import { PageFilters } from '@/components/filters/page-filters'
import type { FilterKey } from '@/components/filters/page-filters'
import { Heading } from './heading'
import { HeadArt } from './head-art'
import { lastHeading, lastTeam, rememberTeam } from './heading-state'
import { ScopeLines } from './scope-lines'
import { TeamKpis } from './team-kpis'
import { useScouting } from '@/hooks/data/use-teams'
import { Skeleton } from '@/components/ui/skeleton'
import { mapTitle } from '@/lib/text/format'
import { GoLink } from '@/components/shared/layout/go'
import { Card } from '@/components/ui/card'
import { FormCode } from '@/components/shared/charts/form-code'
import { useForm } from '@/hooks/data/use-form'
import { Hint } from '@/components/shared/tips/hint'
import { LyingSnow } from '@/components/app/winter/lying-snow'

type PageHeadProps = {
  detail?: boolean
  children?: ReactNode
  filters?: FilterKey[]
  title?: string
  sub?: ReactNode
  map?: string
}

type TeamLineProps = { slug: string; path: string; map?: string; still: boolean }

function TeamLine({ slug, path, map, still }: TeamLineProps) {
  const { team } = useScouting()
  const tab = tabOf(path)
  const uses = USES[tab ?? 'economy']
  const vs = useCarriedSearch(slug, true).vs
  const vsName = useTeamList().name
  const links = useLinks()
  return (
    <p
      className={`${still ? '' : 'head-sub '}mb-2.5 ml-1.5 font-label text-label font-medium text-muted-foreground [--hd:120ms]`}
    >
      <span className="-mx-1 rounded-sm bg-card/90 box-decoration-clone px-1 py-0.5">
        <span className="text-brand">{'{'}</span>{' '}
        <GoLink go={tab === 'start' ? undefined : links.team(slug)}>{team?.name ?? slug}</GoLink>
        {team?.competition && `, ${team.competition}`}
        {map && ' · '}
        {map && <GoLink go={links.map(map)}>{mapTitle(map)}</GoLink>}
        {uses.vs && vs && ' · vs '}
        {uses.vs && vs && <GoLink go={links.team(vs)}>{vsName(vs)}</GoLink>}{' '}
        <span className="text-brand">{'}'}</span>
      </span>
    </p>
  )
}

const SubLine = ({ children }: { children: ReactNode }) => (
  <p className="head-sub mt-2.5 text-foreground/90">
    <span className="-mx-1 rounded-sm bg-card/90 box-decoration-clone px-1 py-0.5">{children}</span>
  </p>
)

export function PageHead({ detail, children, filters, title, sub, map }: PageHeadProps) {
  const { slug, window } = useScouting()
  const path: string = useMatch({ strict: false }).fullPath
  const tab = TABS.find((t) => t.to === path.replace(/(.)\/$/, '$1'))
  const [shownBefore] = useState(() => lastHeading() !== undefined)
  const [sameTeam] = useState(() => !!slug && lastTeam() === slug)
  useEffect(() => rememberTeam(slug), [slug])
  const start = !slug || tabOf(path) === 'start'
  const won = useForm(start ? slug : undefined, window)
  const heading = title ?? tab?.label ?? ''
  const shown = <Heading key={heading} text={heading} />
  return (
    <>
      <div data-page-head className="relative">
        <Card
          data-head={shownBefore ? 'still' : ''}
          className={`${shownBefore ? 'in ' : ''}relative flex overflow-hidden px-(--g) py-5 lg:min-h-28`}
        >
          <HeadArt />
          <div className="pointer-events-none relative flex w-full flex-wrap items-center justify-between gap-x-8 gap-y-5 [&_:is(span,dl)]:pointer-events-auto">
            <div className="min-w-0 flex-[1_1_22rem] self-start">
              {slug && <TeamLine slug={slug} path={path} map={map} still={sameTeam} />}
              <h1 className="text-page font-bold break-words">
                {slug && sub ? (
                  <Hint
                    plain
                    side="right"
                    tip={
                      <>
                        {sub}
                        {detail && <ScopeLines window={window} map={map} />}
                      </>
                    }
                  >
                    {shown}
                  </Hint>
                ) : (
                  shown
                )}
              </h1>
              {!slug && sub && <SubLine>{sub}</SubLine>}
            </div>
            {slug && start && (
              <div className="grid gap-3 max-sm:w-full">
                <TeamKpis team={slug} window={window} map={map} still={sameTeam} />
                <FormCode won={won} className="w-full rounded-sm bg-card/90 px-1" />
              </div>
            )}
          </div>
        </Card>
        <LyingSnow place="head-left" size="big" corner="left" />
        <LyingSnow place="head-right" size="big" corner="right" />
      </div>
      {filters && <PageFilters keys={filters} map={map} actions={children} />}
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

export function Status(props: StatusProps) {
  const { pending, res } = props
  if (pending)
    return (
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
  if ('res' in props && !res) return <ErrorNotice />
  return null
}
