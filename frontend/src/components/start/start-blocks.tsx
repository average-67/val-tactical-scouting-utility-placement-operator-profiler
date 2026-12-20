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
import { usePageSearch } from '@/hooks/use-teams'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { WindowKind } from '@/lib/nav/window'

export function useStartSearch() {
  const search = usePageSearch()
  return { ...search, window: search.window ?? WindowKind.all }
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

type GapListProps = { children: ReactNode }

export function GapList({ children }: GapListProps) {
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
