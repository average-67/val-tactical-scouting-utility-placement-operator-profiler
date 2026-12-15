import { Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { CountryFlag } from '@/components/shared/player-flag'
import { teamPlace } from '@/lib/teams/team-info'
import { TeamBadge } from './team-badge'
import type { TeamOption } from '@/lib/teams/team-option'

const STEP = 16

export function TeamList({
  teams,
  onPick,
}: {
  teams: TeamOption[]
  onPick: (slug: string) => void
}) {
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(STEP)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (
        e.key.length !== 1 ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        t.isContentEditable ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)
      )
        return
      input.current?.focus()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  const needle = query.trim().toLowerCase()
  const matches = teams.filter((t) => `${t.name} ${t.tag}`.toLowerCase().includes(needle))
  const left = matches.length - shown
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-w-0 flex-1 basis-72 items-center gap-2 rounded-md border border-input bg-card px-3 py-2.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring sm:max-w-[480px]">
          <Search aria-hidden className="size-4 shrink-0 text-faint" />
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(e) => (setQuery(e.target.value), setShown(STEP))}
            placeholder="Search teams or tags"
            aria-label="Search teams"
            className="w-full min-w-0 bg-transparent outline-none"
          />
        </label>
      </div>
      <ul className="mt-4 grid [--reveal-fade:300ms] [--reveal-rise:350ms] [--reveal-step:35ms] grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
        {matches.slice(0, shown).map((t) => (
          <li key={t.slug}>
            <button
              type="button"
              aria-disabled={!!t.off}
              title={t.off}
              onClick={() => !t.off && onPick(t.slug)}
              className={cn(
                'lift flex w-full min-w-0 items-center gap-4 rounded-lg border border-border bg-card p-4 text-left hover:border-input sm:px-6 sm:py-8',
                t.off && 'cursor-not-allowed opacity-45',
              )}
            >
              <TeamBadge slug={t.slug} tag={t.tag} />
              <span className="min-w-0">
                <span className="block font-semibold break-words">{t.name}</span>
                <TeamPlace slug={t.slug} />
                {t.off && <span className="block text-caption text-faint">{t.off}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {matches.length === 0 && (
        <p className="mt-4 text-muted-foreground">No team matches “{query}”.</p>
      )}
      {left > 0 && (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => setShown(shown + STEP)}
            className="min-w-[200px] rounded-md bg-raised px-6 py-2.5 font-medium hover:bg-accent"
          >
            Load more ({left})
          </button>
        </div>
      )}
    </>
  )
}

function TeamPlace({ slug }: { slug: string }) {
  const place = teamPlace(slug)
  if (!place) return null
  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-caption text-muted-foreground">
      {place.flag && <CountryFlag code={place.flag} named />}
      {place.label}
    </span>
  )
}
