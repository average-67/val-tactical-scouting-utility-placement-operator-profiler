import { Link, useSearch } from '@tanstack/react-router'
import { type ComponentProps, createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { Rate } from '@/api/generated'
import { RateText } from './rate'

/** Shared by both apps: byte-identical. Start's blocks: the tested findings first, the held strip, and what has too little data, last. */

type To = ComponentProps<typeof Link>['to']

/** Start reads all games when the URL names no window; its links carry that window, so the page they open counts the same x/n. */
export function useStartSearch() {
  const search = useSearch({ from: '__root__' }) as { window?: string }
  return { ...search, window: search.window ?? 'all' }
}

const COLS = ['', 'md:grid-cols-1', 'md:grid-cols-2', 'md:grid-cols-3']

/** One tested finding about the scouted team: a sentence, its sample, a small visual and how often this kind of finding held across the league. */
export type Sure = { key: string; visual: ReactNode; sentence: ReactNode; rate: Rate; held?: ReactNode; to: To; more: string }

/** "What we're sure of": up to three cards, never padded; none at all when nothing qualifies. */
export function SureCards({ cards, pending }: { cards: Sure[]; pending?: boolean }) {
  const search = useStartSearch()
  if (pending)
    return (
      <div role="status" aria-label="Loading" className="mt-6 h-36 animate-pulse rounded-lg bg-accent-tint">
        <span className="sr-only">Loading what we're sure of</span>
      </div>
    )
  if (cards.length === 0) return null
  return (
    <section aria-labelledby="sure-h" className="mt-6">
      <h2 id="sure-h" className="text-section font-semibold">What we're sure of</h2>
      <p className="mt-0.5 text-label text-faint">Only findings of a kind that held up in later games, across every team</p>
      {/* as many columns as cards: two cards never leave an empty third */}
      <ul className={`mt-3 grid gap-4 ${COLS[Math.min(cards.length, 3)]}`}>
        {cards.slice(0, 3).map((c) => (
          <li key={c.key} data-attn="sure-card" className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-5 shadow-1">
            <div className="flex items-start gap-3">
              <span className="shrink-0">{c.visual}</span>
              <p className="min-w-0 font-semibold leading-snug">{c.sentence}</p>
            </div>
            <RateText rate={c.rate} />
            {c.held && <p className="text-label text-muted-foreground">{c.held}</p>}
            <Link to={c.to} search={search as never} className="mt-auto text-label text-accent-text hover:underline">
              {c.more}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** One tested kind: our result against the plain league one, each already written with its x/n. */
export type HeldItem = { key: string; label: string; ours: ReactNode; league?: ReactNode }

/** "How often these held": the tested wins in one strip, with the way to the Accuracy page. */
export function HeldStrip({ items, note }: { items: HeldItem[]; note: string }) {
  const search = useStartSearch()
  if (items.length === 0) return null
  return (
    <section aria-labelledby="held-h" className="mt-8 border-t border-border pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="held-h" className="text-section font-semibold">How often these held</h2>
        <Link to="/accuracy" search={search as never} className="text-label text-accent-text hover:underline">
          How we test them
        </Link>
      </div>
      <p className="mt-0.5 text-label text-faint">{note}</p>
      <ul className="mt-3 grid gap-x-8 gap-y-2 md:grid-cols-2">
        {items.map((i) => (
          <li key={i.key} className="flex flex-wrap items-baseline gap-x-2">
            <span className="w-full min-w-0 sm:w-auto sm:flex-1">{i.label}</span>
            {i.ours}
            {i.league && <span className="text-label text-muted-foreground">league {i.league}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** A block with too little data in this window: what it is, why, and one button that may fix it. */
export type Gap = { title: string; reason: string; fix?: { label: string; run: () => void } }
const Gaps = createContext<(key: string, gap?: Gap) => void>(() => {})

/** Reports a block as empty (or, with no gap, as filled): it then leaves its place and is listed under "Not enough data yet". */
export function useGap(key: string, gap?: Gap) {
  const report = useContext(Gaps)
  const reason = gap ? `${gap.title}|${gap.reason}|${gap.fix?.label ?? ''}` : ''
  // the fix runs the latest callback, so a click never brings back filters changed since the gap was listed
  const latest = useRef(gap)
  latest.current = gap
  useEffect(() => {
    report(key, gap && { ...gap, fix: gap.fix && { label: gap.fix.label, run: () => latest.current?.fix?.run() } })
    return () => report(key)
  }, [key, reason]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Collects the empty blocks of its children and lists them after them, collapsed, each with its reason and fix. */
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
        <details data-attn="not-enough" className="mt-8 rounded-lg border border-border bg-card p-4">
          <summary className="cursor-pointer text-section font-semibold">Not enough data yet ({list.length})</summary>
          <p className="mt-1 text-label text-faint">Each needs more games in this window; the button beside it widens the window where that helps.</p>
          <ul className="mt-3 divide-y divide-border">
            {list.map(([key, g]) => (
              <li key={key} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="font-medium">{g.title}</span>
                  <span className="block text-label text-muted-foreground">{g.reason}</span>
                </span>
                {g.fix && (
                  <button type="button" onClick={g.fix.run} className="rounded-md border border-border px-3 py-1.5 text-label font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
                    {g.fix.label}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Gaps.Provider>
  )
}
