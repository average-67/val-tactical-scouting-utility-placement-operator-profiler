import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { PageHead } from '@/components/scout/page-head'
import { useTeamList } from '@/components/scout/use-teams'
import { TeamBadge } from '@/components/scout/team-badge'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/teams')({ component: Teams })

const STEP = 16
const REGIONS = ['Americas', 'EMEA', 'Pacific', 'China', 'International'] as const

const regionOf = (league: string) => {
  if (/Americas|NA$|BR$|LATAM/.test(league)) return 'Americas'
  if (/EMEA/.test(league)) return 'EMEA'
  if (/Pacific|JPN|SEA|KR|Oceania/.test(league)) return 'Pacific'
  if (/China|CN$/.test(league)) return 'China'
  return 'International'
}

function Teams() {
  const navigate = useNavigate()
  const all = useTeamList().options
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState<string>()
  const [shown, setShown] = useState(STEP)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      input.current?.focus()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  const regions = REGIONS.filter((r) => all.some((t) => regionOf(t.group) === r))
  const needle = query.trim().toLowerCase()
  const teams = all.filter((t) => (!region || regionOf(t.group) === region) && `${t.name} ${t.tag}`.toLowerCase().includes(needle))
  const left = teams.length - shown
  const chip = (on: boolean) => cn('rounded-md border px-3 py-1.5 text-label', on ? 'border-input bg-raised text-foreground' : 'border-border text-muted-foreground hover:border-input')

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHead title="Choose your team" />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-w-0 flex-1 basis-72 items-center gap-2 rounded-md border border-input bg-card px-3 py-2.5 sm:max-w-[480px]">
          <Search aria-hidden className="size-4 shrink-0 text-faint" />
          <input ref={input} type="search" value={query} onChange={(e) => (setQuery(e.target.value), setShown(STEP))} placeholder="Search teams or tags" aria-label="Search teams" className="w-full min-w-0 bg-transparent outline-none" />
        </label>
        {regions.length > 1 && (
          <div role="group" aria-label="Region" className="flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={!region} onClick={() => (setRegion(undefined), setShown(STEP))} className={chip(!region)}>
              All regions
            </button>
            {regions.map((r) => (
              <button key={r} type="button" aria-pressed={region === r} onClick={() => (setRegion(r), setShown(STEP))} className={chip(region === r)}>
                {r}
              </button>
            ))}
          </div>
        )}
      </div>
      <ul className="mt-4 grid [--reveal-fade:300ms] [--reveal-rise:350ms] [--reveal-step:35ms] grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
        {teams.slice(0, shown).map((t) => (
          <motion.li key={t.slug} layout="position" transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}>
            <button type="button" onClick={() => navigate({ to: '/', search: { team: t.slug } })} className="lift flex w-full min-w-0 items-center gap-4 rounded-lg border border-border bg-card p-4 text-left hover:border-input sm:px-6 sm:py-8">
              <TeamBadge slug={t.slug} tag={t.tag} />
              <span className="min-w-0 font-semibold break-words">{t.name}</span>
            </button>
          </motion.li>
        ))}
      </ul>
      {teams.length === 0 && <p className="mt-4 text-muted-foreground">No team matches “{query}”.</p>}
      {left > 0 && (
        <div className="mt-5 flex justify-center">
          <button type="button" onClick={() => setShown(shown + STEP)} className="min-w-[200px] rounded-md bg-raised px-6 py-2.5 font-medium hover:bg-accent">
            Load more ({left})
          </button>
        </div>
      )}
    </div>
  )
}
