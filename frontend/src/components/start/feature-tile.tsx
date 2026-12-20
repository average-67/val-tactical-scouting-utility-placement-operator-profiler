import { Link, useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { FileRouteTypes } from '@/routeTree.gen'
import { cn } from '@/lib/utils'
import { Tip } from '@/components/shared/hint'
import { useGap, useStartSearch } from './start-blocks'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'
import { WindowKind } from '@/lib/nav/window'

type TileGridProps = { children: ReactNode }

export function TileGrid({ children }: TileGridProps) {
  return (
    <div className="mt-3 grid gap-4 md:grid-cols-3 md:[&>:last-child:nth-child(3n+1)]:col-span-3 md:[&>:last-child:nth-child(3n+2)]:col-span-2">
      {children}
    </div>
  )
}

type FeatureTileProps = {
  to: Extract<FileRouteTypes['to'], `/teams/$team/${string}`>
  name: string
  line: string
  lead?: boolean
  empty?: boolean
  why?: string
  children: ReactNode
}

export function FeatureTile({ to, name, line, lead, empty, why, children }: FeatureTileProps) {
  const search = usePageSearch()
  const team = useRouteTeam()
  const start = useStartSearch()
  const navigate = useNavigate()
  const wide = !search.window || search.window === WindowKind.all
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
      <Tip tip={line}>
        <Card
          asChild
          className={cn(
            'lift flex min-w-0 flex-1 flex-col p-5 shadow-1',
            lead ? 'border-brand/50' : '',
          )}
        >
          <Link to={to} params={{ team: team ?? '' }} search={start}>
            <h3 className={cn(lead ? 'text-kpi font-semibold' : 'text-section font-semibold')}>
              {name}
            </h3>
            <p className="mt-1 text-label text-muted-foreground md:hidden">{line}</p>
            <div className="mt-4 flex min-h-20 min-w-0 flex-col gap-3">{children}</div>
          </Link>
        </Card>
      </Tip>
    </div>
  )
}

type PeekProps<T> = {
  pending: boolean
  data: T | undefined
  children: (d: T) => ReactNode
}

export function Peek<T>({ pending, data, children }: PeekProps<T>) {
  if (pending) return <Skeleton role="status" aria-label="Loading" className="h-20 rounded-md" />
  if (data === undefined)
    return <p className="text-label text-muted-foreground">Too few games to show in this window.</p>
  return <>{children(data)}</>
}
