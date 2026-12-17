import { Link } from '@tanstack/react-router'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react'
import type { Rate } from '@/api/generated'
import { RateText } from '@/components/shared/rate'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import { Skeleton } from '@/components/ui/skeleton'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'

type To =
  | '/teams/$team/habits'
  | '/teams/$team/operator'
  | '/teams/$team/spots'
  | '/teams/$team/veto'

export function useStartSearch() {
  const search = usePageSearch()
  return { ...search, window: search.window ?? 'all' }
}

const COLS = ['', 'md:grid-cols-1', 'md:grid-cols-2', 'md:grid-cols-3']

export type Sure = {
  key: string
  visual: ReactNode
  sentence: ReactNode
  rate: Rate
  held?: ReactNode
  margin?: number
  to: To
  more: string
  map?: string
}

const margin = (c: Sure) => c.margin ?? -Infinity
const byMargin = (a: Sure, b: Sure) =>
  margin(a) === margin(b) ? 0 : margin(b) > margin(a) ? 1 : -1

export function SureCards({ cards, pending }: { cards: Sure[]; pending?: boolean }) {
  const search = useStartSearch()
  const team = useRouteTeam()
  if (!pending && cards.length === 0) return null
  return (
    <section aria-labelledby="sure-h" className="mt-6">
      <h2 id="sure-h" className="text-section font-semibold">
        What we're sure of
      </h2>
      <p className="mt-0.5 text-label text-faint">
        Only findings of a kind that held up in later games, across every team
      </p>
      {pending && (
        <div role="status" aria-label="Loading" className={`mt-3 grid gap-4 ${COLS[3]}`}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="late-in h-60" />
          ))}
        </div>
      )}
      {!pending && (
        <ul className={`mt-3 grid gap-4 ${COLS[Math.min(cards.length, 3)]}`}>
          {[...cards]
            .sort(byMargin)
            .slice(0, 3)
            .map((c) => (
              <Card asChild className="flex min-w-0 flex-col gap-3 p-5 shadow-1">
                <li key={c.key} data-attn="sure-card">
                  <div className="flex items-start gap-3">
                    <span className="shrink-0">{c.visual}</span>
                    <p className="min-w-0 font-semibold leading-snug">{c.sentence}</p>
                  </div>
                  <RateText rate={c.rate} />
                  {c.held && <p className="text-label text-muted-foreground">{c.held}</p>}
                  <Link
                    to={c.to}
                    params={{ team: team ?? '' }}
                    search={{ ...search, ...(c.map ? { map: c.map } : {}) }}
                    className={cn(
                      buttonVariants({ variant: 'link' }),
                      'mt-auto inline-flex min-h-11 items-center text-label',
                    )}
                  >
                    {c.more}
                  </Link>
                </li>
              </Card>
            ))}
        </ul>
      )}
    </section>
  )
}

type HeldItem = { key: string; label: string; ours: ReactNode; league?: ReactNode }

export function HeldStrip({ items, note }: { items: HeldItem[]; note: string }) {
  if (items.length === 0) return null
  return (
    <section aria-labelledby="held-h" className="reveal mt-8 border-t border-border pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="held-h" className="text-section font-semibold">
          How often these held
        </h2>
        <Link
          to="/accuracy"
          className={cn(
            buttonVariants({ variant: 'link' }),
            'inline-flex min-h-11 items-center text-label',
          )}
        >
          How we test them
        </Link>
      </div>
      <p className="mt-0.5 text-label text-faint">{note}</p>
      <ul className="mt-3 grid gap-x-8 gap-y-2 md:grid-cols-2">
        {items.map((i) => (
          <li key={i.key} className="flex flex-wrap items-baseline gap-x-2">
            <span className="w-full min-w-0 sm:w-auto sm:flex-1">{i.label}</span>
            {i.ours}
            {i.league && (
              <span className="text-label text-muted-foreground">league {i.league}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

type Gap = { title: string; reason: string; fix?: { label: string; run: () => void } }
const Gaps = createContext<(key: string, gap?: Gap) => void>(() => {})

export function useGap(key: string, gap?: Gap) {
  const report = useContext(Gaps)
  const reason = gap ? `${gap.title}|${gap.reason}|${gap.fix?.label ?? ''}` : ''
  const latest = useRef(gap)
  latest.current = gap
  const publish = useEffectEvent(() =>
    report(
      key,
      gap && {
        ...gap,
        fix: gap.fix && { label: gap.fix.label, run: () => latest.current?.fix?.run() },
      },
    ),
  )
  useEffect(() => {
    publish()
    return () => report(key)
  }, [key, reason, report])
}

export function GapList({ children }: { children: ReactNode }) {
  const [gaps, setGaps] = useState<Record<string, Gap>>({})
  const report = useCallback((key: string, gap?: Gap) => {
    setGaps((g) => {
      if (!gap && !(key in g)) return g
      const next = { ...g }
      if (gap) next[key] = gap
      else delete next[key]
      return next
    })
  }, [])
  const list = Object.entries(gaps)
  return (
    <Gaps.Provider value={report}>
      {children}
      {list.length > 0 && (
        <Card asChild className="mt-8 p-4">
          <details data-attn="not-enough">
            <summary className="cursor-pointer text-section font-semibold">
              Not enough data yet ({list.length})
            </summary>
            <p className="mt-1 text-label text-faint">
              Each needs more games in this window; the button beside it widens the window where
              that helps.
            </p>
            <ul className="mt-3 divide-y divide-border">
              {list.map(([key, g]) => (
                <li key={key} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="font-medium">{g.title}</span>
                    <span className="block text-label text-muted-foreground">{g.reason}</span>
                  </span>
                  {g.fix && (
                    <Button
                      onClick={g.fix.run}
                      variant="ghost"
                      className="border border-border px-3 py-1.5 text-label font-medium"
                    >
                      {g.fix.label}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </details>
        </Card>
      )}
    </Gaps.Provider>
  )
}
