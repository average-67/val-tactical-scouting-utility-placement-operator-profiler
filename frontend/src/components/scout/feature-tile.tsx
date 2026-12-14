import { Link, useNavigate } from '@tanstack/react-router'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Hint } from './hint'
import { useGap, useStartSearch } from './start-blocks'
import { usePageSearch, useRouteTeam } from './use-teams'

export function Showcase({ children, three }: { children: ReactNode; three?: boolean }) {
  return (
    <div
      className={cn(
        'mt-3 grid gap-4 md:grid-cols-2',
        three ? 'md:max-xl:[&>:last-child:nth-child(odd)]:col-span-2 xl:grid-cols-3 xl:[&>:last-child:nth-child(3n+1)]:col-span-3 xl:[&>:last-child:nth-child(3n+2)]:col-span-2' : 'md:[&>:last-child:nth-child(odd)]:col-span-2',
      )}
    >
      {children}
    </div>
  )
}

export function TileGrid({ children }: { children: ReactNode }) {
  return <div className="mt-3 grid gap-4 md:grid-cols-3 md:[&>:last-child:nth-child(3n+1)]:col-span-3 md:[&>:last-child:nth-child(3n+2)]:col-span-2">{children}</div>
}

export function FeatureTile({ to, name, line, lead, empty, why, children }: { to: ComponentProps<typeof Link>['to']; name: string; line: string; lead?: boolean; empty?: boolean; why?: string; children: ReactNode }) {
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
          reason: why ?? (wide ? 'No answer for this team here yet: too few games, or the page could not load.' : 'No answer in this window: too few games, or the page could not load.'),
          fix: wide ? undefined : { label: 'Try all games', run: () => navigate({ to: '.', search: { ...search, window: undefined } }) },
        }
      : undefined,
  )
  if (empty) return null
  return (
    <div className="reveal relative flex min-w-0">
      <Link
        to={to}
        params={{ team } as never}
        search={start as never}
        className={cn('lift flex min-w-0 flex-1 flex-col rounded-lg border bg-card p-5 shadow-1', lead ? 'border-brand/50' : 'border-border')}
      >
        <h3 className={cn('pr-8', lead ? 'text-kpi font-semibold' : 'text-section font-semibold')}>{name}</h3>
        {/* a fixed preview height: the skeleton and the answer take the same room, so the grid does not jump */}
        <div className="mt-4 flex min-h-20 min-w-0 flex-col gap-3">{children}</div>
      </Link>
      <Hint label={name} className="absolute top-4 right-4">{line}</Hint>
    </div>
  )
}

export function Peek<T>({ pending, data, children }: { pending: boolean; data: T | undefined; children: (d: T) => ReactNode }) {
  if (pending)
    return (
      <div role="status" aria-label="Loading" className="h-20 animate-pulse rounded-md bg-track" />
    )
  if (data === undefined) return <p className="text-label text-muted-foreground">Too few games to show in this window.</p>
  return <>{children(data)}</>
}
