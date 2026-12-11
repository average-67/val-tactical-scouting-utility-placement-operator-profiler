import { Link, useSearch } from '@tanstack/react-router'
import { ArrowUpRight } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { useReveal } from './reveal'

/** The start page's bento grid: one column on phones, two from 768, three from 1280. */
export function TileGrid({ children }: { children: ReactNode }) {
  return <div className="mt-6 grid auto-rows-min items-start gap-4 md:grid-cols-2 xl:grid-cols-3">{children}</div>
}

/** One feature as a live tile: its name, what it does in a line, a small preview, and the whole tile links to the page with the team and window kept. */
export function FeatureTile({ to, name, line, wide, children }: { to: ComponentProps<typeof Link>['to']; name: string; line: string; wide?: boolean; children: ReactNode }) {
  const search = useSearch({ from: '__root__' })
  return (
    <Link
      to={to}
      search={search as never}
      {...useReveal()}
      aria-label={`${name}: ${line}`}
      className={cn('panel-live group flex min-w-0 flex-col rounded-lg border border-border bg-card p-5 transition-colors hover:border-brand', wide && 'md:col-span-2')}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-section font-semibold">{name}</h3>
        <ArrowUpRight aria-hidden className="size-4 shrink-0 text-faint transition-colors group-hover:text-brand" />
      </div>
      <p className="mt-0.5 text-label text-faint">{line}</p>
      <div className="mt-4 flex min-w-0 flex-col gap-3">{children}</div>
    </Link>
  )
}

/** A tile's preview from one API answer: a skeleton while it loads, a plain line when there is none, else the preview. */
export function Peek<T>({ pending, data, children }: { pending: boolean; data: T | undefined; children: (d: T) => ReactNode }) {
  if (pending) return <div aria-label="Loading" className="h-16 animate-pulse rounded-md bg-accent-tint" />
  if (data === undefined) return <p className="text-label text-muted-foreground">Nothing to show for this window.</p>
  return <>{children(data)}</>
}
