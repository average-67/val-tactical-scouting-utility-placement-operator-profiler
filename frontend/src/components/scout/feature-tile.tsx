import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { useGap, useStartSearch } from './start-blocks'

/** The start page's key tools: one column on phones, a row as tall as its tallest tile. `three` puts three side by side from 1280; a last tile alone in its row spans it. */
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

/** The other pages as tiles: one column on phones, three from 768; a last row with one or two tiles fills its width. */
export function TileGrid({ children }: { children: ReactNode }) {
  return <div className="mt-3 grid gap-4 md:grid-cols-3 md:[&>:last-child:nth-child(3n+1)]:col-span-3 md:[&>:last-child:nth-child(3n+2)]:col-span-2">{children}</div>
}

/**
 * One feature as a live tile (`lead`: a key tool, bigger title and an accent edge): its name, what it does in a line, a small preview, and the whole tile links
 * to the page with the team and window kept. `empty`: its answer has nothing to show in this window, so the tile leaves the grid for "Not enough data yet".
 */
export function FeatureTile({ to, name, line, lead, empty, children }: { to: ComponentProps<typeof Link>['to']; name: string; line: string; lead?: boolean; empty?: boolean; children: ReactNode }) {
  const search = useSearch({ from: '__root__' }) as { window?: string }
  const start = useStartSearch()
  const navigate = useNavigate()
  const wide = !search.window || search.window === 'all'
  useGap(
    name,
    empty
      ? {
          title: name,
          reason: wide ? 'No answer for this team here yet: too few games, or the page could not load.' : 'No answer in this window: too few games, or the page could not load.',
          fix: wide ? undefined : { label: 'Try all games', run: () => navigate({ to: '.', search: { ...search, window: undefined } as never }) },
        }
      : undefined,
  )
  if (empty) return null
  return (
    <Link
      to={to}
      search={start as never}
      className={cn('lift flex min-w-0 flex-col rounded-lg border bg-card p-5 shadow-1', lead ? 'border-brand/50' : 'border-border')}
    >
      <h3 className={lead ? 'text-kpi font-semibold' : 'text-section font-semibold'}>{name}</h3>
      <p className="mt-0.5 text-label text-faint">{line}</p>
      {/* a fixed preview height: the skeleton and the answer take the same room, so the grid does not jump */}
      <div className="mt-4 flex min-h-20 min-w-0 flex-col gap-3">{children}</div>
    </Link>
  )
}

/** A tile's preview from one API answer: a skeleton while it loads, a plain line when there is none, else the preview. */
export function Peek<T>({ pending, data, children }: { pending: boolean; data: T | undefined; children: (d: T) => ReactNode }) {
  if (pending)
    return (
      <div role="status" aria-label="Loading" className="h-20 animate-pulse rounded-md bg-accent-tint" />
    )
  if (data === undefined) return <p className="text-label text-muted-foreground">Too few games to show in this window.</p>
  return <>{children(data)}</>
}
