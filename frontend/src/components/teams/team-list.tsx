import { Link } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { type ComponentProps, useEffect, useRef } from 'react'
import { useKept } from '@/hooks/use-kept'
import type { Go } from '@/lib/nav/go'
import { cn } from '@/lib/utils'
import { GoSign } from '@/components/shared/go'
import { Flag } from '@/components/shared/player-flag'
import { teamPlace } from '@/lib/teams/team-info'
import { searchTeams } from '@/lib/teams/team-search'
import { REGIONS, regionOf, TOP_LEAGUES } from '@/lib/teams/team-region'
import { type Field, FilterPanel } from '@/components/filters/filter-panel'
import { TeamBadge } from './team-badge'
import { cloud9First, type TeamOption } from '@/lib/teams/team-option'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

const STEP = 16

const teamRegion = (t: TeamOption) => regionOf(t.group, t) ?? ''

// the top leagues in their own order, then the leagues with most teams
const leagueRank = (league: string) => {
  const at = (TOP_LEAGUES as readonly string[]).indexOf(league)
  return at < 0 ? TOP_LEAGUES.length : at
}
const placeOf = (t: TeamOption) => teamPlace(t)?.label ?? ''
const teamCount = (n: number) => `${n} ${n === 1 ? 'team' : 'teams'}`

function useLeagueFilter(teams: TeamOption[]) {
  const [regions, setRegions] = useKept<string[]>('team regions', [])
  const [leagues, setLeagues] = useKept<string[]>('team leagues', [])
  const [places, setPlaces] = useKept<string[]>('team countries', [])
  const region: Field = {
    key: 'region',
    label: 'Region',
    any: 'All regions',
    multi: true,
    values: regions,
    choices: REGIONS.filter((r) => teams.some((t) => teamRegion(t) === r)).map((r) => ({
      value: r,
      label: r,
    })),
    onChange: (v) => {
      setRegions(v)
      setLeagues((picked) =>
        picked.filter(
          (l) => v.length === 0 || teams.some((t) => t.group === l && v.includes(teamRegion(t))),
        ),
      )
    },
  }
  const inRegion = teams.filter((t) => regions.length === 0 || regions.includes(teamRegion(t)))
  const perLeague = new Map<string, number>()
  inRegion.forEach((t) => perLeague.set(t.group, (perLeague.get(t.group) ?? 0) + 1))
  const league: Field = {
    key: 'league',
    label: 'League',
    any: 'All leagues',
    multi: true,
    values: leagues,
    choices: [...perLeague]
      .sort((a, b) => leagueRank(a[0]) - leagueRank(b[0]) || b[1] - a[1])
      .map(([value, n]) => ({ value, label: value, note: teamCount(n) })),
    onChange: setLeagues,
  }
  const inLeague = inRegion.filter((t) => leagues.length === 0 || leagues.includes(t.group))
  const perPlace = new Map<string, { n: number; flag?: string }>()
  for (const t of inLeague) {
    const place = teamPlace(t)
    if (place)
      perPlace.set(place.label, { n: (perPlace.get(place.label)?.n ?? 0) + 1, flag: place.flag })
  }
  const listed = places.filter((p) => perPlace.has(p))
  if (teams.length && listed.length !== places.length) setPlaces(listed)
  const from: Field = {
    key: 'country',
    label: 'Country',
    any: 'All countries',
    multi: true,
    values: listed,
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
    kept: inLeague.filter((t) => listed.length === 0 || listed.includes(placeOf(t))),
  }
}

type TeamListProps = {
  teams: TeamOption[]
  linkOf: (slug: string) => Go
}

export function TeamList({ teams, linkOf }: TeamListProps) {
  const { fields, kept } = useLeagueFilter(teams)
  const [query, setQuery] = useKept('team search', '')
  const [shown, setShown] = useKept('teams shown', STEP)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (
        e.key.length !== 1 ||
        e.key === ' ' ||
        e.defaultPrevented ||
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
  const matches = cloud9First(searchTeams(kept, query, (t) => [t.name, t.tag, placeOf(t), t.group]))
  const left = matches.length - shown
  return (
    <>
      <FilterPanel
        windows={[]}
        window=""
        onWindow={() => {}}
        fields={fields}
        total={kept.length}
        unit="teams"
        onClear={() => fields.forEach((f) => f.onChange([]))}
      />
      <div className="mt-(--g) flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-w-0 flex-1 basis-72 items-center gap-2 rounded-md border border-input bg-card px-3 py-2.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring sm:max-w-[480px]">
          <Search aria-hidden className="size-4 shrink-0 text-faint" />
          <input
            ref={input}
            type="search"
            spellCheck={false}
            value={query}
            onChange={(e) => (setQuery(e.target.value), setShown(STEP))}
            placeholder="Search teams, countries or leagues"
            aria-label="Search teams"
            className="w-full min-w-0 bg-transparent outline-none"
          />
        </label>
      </div>
      <ul className="mt-4 grid [--reveal-fade:300ms] [--reveal-rise:350ms] [--reveal-step:35ms] grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {matches.slice(0, shown).map((t) => (
          <li key={t.slug}>
            <Card
              asChild
              className={cn(
                'dark-panel flex h-full w-full min-w-0 items-center gap-4 p-4 text-left sm:px-6 sm:py-5',
                t.off ? 'text-muted-foreground [&_img]:opacity-45 [&_img]:grayscale' : 'lift',
              )}
            >
              <Tile go={t.off ? undefined : linkOf(t.slug)}>
                <TeamBadge slug={t.slug} tag={t.tag} />
                <span className="min-w-0">
                  <span className="block font-semibold break-words">
                    {t.name}
                    {!t.off && <GoSign />}
                  </span>
                  <TeamPlace team={t} />
                  <span className="mt-0.5 block text-caption text-faint">{t.sub}</span>
                  {t.off && <span className="block text-caption text-faint">{t.off}</span>}
                </span>
              </Tile>
            </Card>
          </li>
        ))}
      </ul>
      {matches.length === 0 && (
        <p className="mt-4 text-muted-foreground">No team matches “{query}”.</p>
      )}
      {left > 0 && (
        <Button
          onClick={() => setShown(shown + STEP)}
          variant="outline"
          size="touch"
          className="mt-3"
        >
          Load more ({left})
        </Button>
      )}
    </>
  )
}

type TileProps = ComponentProps<'div'> & { go?: Go }

const Tile = ({ go, children, className }: TileProps) =>
  go ? (
    <Link {...go} className={className}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  )

type TeamPlaceProps = { team: TeamOption }

function TeamPlace({ team }: TeamPlaceProps) {
  const place = teamPlace(team)
  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-caption text-muted-foreground">
      {place?.flag && <Flag src={place.flag} />}
      {place?.label ?? team.group}
    </span>
  )
}
