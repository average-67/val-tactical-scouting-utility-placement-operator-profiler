import { Link, useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { FileRouteTypes } from '@/routeTree.gen'
import { cn } from '@/lib/utils'
import { LinkHint } from '@/components/shared/hint'
import { useGap, useStartSearch } from './start-blocks'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'

export function TileGrid({ children }: { children: ReactNode }) {
  return (
    <div className="mt-3 grid gap-4 md:grid-cols-3 md:[&>:last-child:nth-child(3n+1)]:col-span-3 md:[&>:last-child:nth-child(3n+2)]:col-span-2">
      {children}
    </div>
  )
}

export function FeatureTile({
  to,
  name,
  line,
  lead,
  empty,
  why,
  children,
}: {
  to: Extract<FileRouteTypes['to'], `/teams/$team/${string}`>
  name: string
  line: string
  lead?: boolean
  empty?: boolean
  why?: string
  children: ReactNode
}) {
  const search = usePageSearch()
  const team = useRouteTeam()
  const start = useStartSearch()
  const navigate = useNavigate()
  const wide = !search.window || search.window === 'all'
  useGap(
    name,
    empty
      ? {
          title: name,
          reason:
            why ??
            (wide
              ? 'No answer for this team here yet: too few games, or the page could not load.'
              : 'No answer in this window: too few games, or the page could not load.'),
          fix: wide
            ? undefined
            : {
                label: 'Try all games',
                run: () => navigate({ to: '.', search: { ...search, window: undefined } }),
              },
        }
      : undefined,
  )
  if (empty) return null
  return (
    <div className="reveal relative flex min-w-0">
      <LinkHint tip={line}>
        <Link
          to={to}
          params={{ team: team ?? '' }}
          search={start}
          className={cn(
            'lift flex min-w-0 flex-1 flex-col rounded-lg border bg-card p-5 shadow-1',
            lead ? 'border-brand/50' : 'border-border',
          )}
        >
          <h3 className={cn(lead ? 'text-kpi font-semibold' : 'text-section font-semibold')}>
            {name}
          </h3>
          <p className="mt-1 text-label text-muted-foreground md:hidden">{line}</p>
          <div className="mt-4 flex min-h-20 min-w-0 flex-col gap-3">{children}</div>
        </Link>
      </LinkHint>
    </div>
  )
}

export function Peek<T>({
  pending,
  data,
  children,
}: {
  pending: boolean
  data: T | undefined
  children: (d: T) => ReactNode
}) {
  if (pending)
    return (
      <div role="status" aria-label="Loading" className="h-20 animate-pulse rounded-md bg-track" />
    )
  if (data === undefined)
    return <p className="text-label text-muted-foreground">Too few games to show in this window.</p>
  return <>{children(data)}</>
}
