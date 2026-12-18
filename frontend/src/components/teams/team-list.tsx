import { Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Flag } from '@/components/shared/player-flag'
import { teamPlace } from '@/lib/teams/team-info'
import { searchTeams } from '@/lib/teams/team-search'
import { Control, type Field } from '@/components/filters/filter-panel'
import { useStagger } from '@/hooks/use-stagger'
import { leave } from '@/lib/app/leave'
import { TeamBadge } from './team-badge'
import type { TeamOption } from '@/lib/teams/team-option'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

const STEP = 16

const REGIONS = ['Americas', 'EMEA', 'Pacific', 'China', 'International'] as const

const regionOf = (league: string) => {
  if (/Americas|NA$|BR$|LATAM/.test(league)) return 'Americas'
  if (/EMEA/.test(league)) return 'EMEA'
  if (/Pacific|JPN|SEA|KR|Oceania/.test(league)) return 'Pacific'
  if (/China|CN$/.test(league)) return 'China'
  return 'International'
}

const placeOf = (t: TeamOption) => teamPlace(t.slug)?.label ?? ''
const teamCount = (n: number) => `${n} ${n === 1 ? 'team' : 'teams'}`

function useLeagueFilter(teams: TeamOption[]) {
  const [regions, setRegions] = useState<string[]>([])
  const [leagues, setLeagues] = useState<string[]>([])
  const [places, setPlaces] = useState<string[]>([])
  const region: Field = {
    key: 'region',
    label: 'Region',
    any: 'All regions',
    multi: true,
    values: regions,
    choices: REGIONS.filter((r) => teams.some((t) => regionOf(t.group) === r)).map((r) => ({
      value: r,
      label: r,
      note: teamCount(teams.filter((t) => regionOf(t.group) === r).length),
    })),
    onChange: (v) => {
      setRegions(v)
      setLeagues((picked) => picked.filter((l) => v.length === 0 || v.includes(regionOf(l))))
    },
  }
  const inRegion = teams.filter((t) => regions.length === 0 || regions.includes(regionOf(t.group)))
  const perLeague = new Map<string, number>()
  inRegion.forEach((t) => perLeague.set(t.group, (perLeague.get(t.group) ?? 0) + 1))
  const league: Field = {
    key: 'league',
    label: 'League',
    any: 'All leagues',
    multi: true,
    values: leagues,
    choices: [...perLeague]
      .sort((a, b) => b[1] - a[1])
      .map(([value, n]) => ({ value, label: value, note: teamCount(n) })),
    onChange: setLeagues,
  }
  const inLeague = inRegion.filter((t) => leagues.length === 0 || leagues.includes(t.group))
  const perPlace = new Map<string, { n: number; flag?: string }>()
  for (const t of inLeague) {
    const place = teamPlace(t.slug)
    if (place)
      perPlace.set(place.label, { n: (perPlace.get(place.label)?.n ?? 0) + 1, flag: place.flag })
  }
  const from: Field = {
    key: 'country',
    label: 'Country',
    any: 'All countries',
    multi: true,
    values: places,
    choices: [...perPlace]
      .sort((a, b) => b[1].n - a[1].n)
      .map(([value, p]) => ({
        value,
        label: value,
        note: teamCount(p.n),
        icon: p.flag ? <Flag src={p.flag} /> : undefined,
      })),
    onChange: setPlaces,
  }
  return {
    fields: [region, league, from],
    kept: inLeague.filter((t) => places.length === 0 || places.includes(placeOf(t))),
  }
}

export function TeamList({
  teams,
  onPick,
}: {
  teams: TeamOption[]
  onPick: (slug: string) => void
}) {
  const { fields, kept } = useLeagueFilter(teams)
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(STEP)
  const input = useRef<HTMLInputElement>(null)
  const stagger = useStagger<HTMLDivElement>()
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
  const matches = searchTeams(kept, query, (t) => [t.name, t.tag, placeOf(t)])
  const left = matches.length - shown
  return (
    <>
      <div
        ref={stagger}
        role="group"
        aria-label="Filters"
        className="flex flex-wrap gap-x-6 gap-y-3"
      >
        {fields.map((f) => (
          <Control key={f.key} f={f} />
        ))}
        {fields.some((f) => f.values.length > 0) && (
          <Button
            onClick={(e) => leave([e.currentTarget], () => fields.forEach((f) => f.onChange([])))}
            variant="link"
            className="wipe-in shrink-0 whitespace-nowrap text-label text-brand-2"
          >
            Clear all
          </Button>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-w-0 flex-1 basis-72 items-center gap-2 rounded-md border border-input bg-card px-3 py-2.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring sm:max-w-[480px]">
          <Search aria-hidden className="size-4 shrink-0 text-faint" />
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(e) => (setQuery(e.target.value), setShown(STEP))}
            placeholder="Search teams, tags or countries"
            aria-label="Search teams"
            className="w-full min-w-0 bg-transparent outline-none"
          />
        </label>
      </div>
      <ul className="mt-4 grid [--reveal-fade:300ms] [--reveal-rise:350ms] [--reveal-step:35ms] grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
        {matches.slice(0, shown).map((t) => (
          <li key={t.slug}>
            <Card
              asChild
              className={cn(
                'lift flex w-full min-w-0 items-center gap-4 p-4 text-left hover:border-border motion-safe:hover:-translate-y-1 sm:px-6 sm:py-5',
                t.off && 'cursor-not-allowed opacity-45',
              )}
            >
              <button
                type="button"
                aria-disabled={!!t.off}
                onClick={() => !t.off && onPick(t.slug)}
              >
                <TeamBadge slug={t.slug} tag={t.tag} />
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{t.name}</span>
                  <TeamPlace slug={t.slug} />
                  {t.off && <span className="block text-caption text-faint">{t.off}</span>}
                </span>
              </button>
            </Card>
          </li>
        ))}
      </ul>
      {matches.length === 0 && (
        <p className="mt-4 text-muted-foreground">No team matches “{query}”.</p>
      )}
      {left > 0 && (
        <div className="mt-5 flex justify-center">
          <Button
            onClick={() => setShown(shown + STEP)}
            variant="secondary"
            className="min-w-[200px] px-6 py-2.5 font-medium hover:bg-accent"
          >
            Load more ({left})
          </Button>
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
      {place.flag && <Flag src={place.flag} />}
      {place.label}
    </span>
  )
}
