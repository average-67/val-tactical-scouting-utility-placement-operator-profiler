import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import type { Field } from '@/components/filters/filter-panel'
import { PageFilters } from '@/components/filters/page-filters'
import { PageHead } from '@/components/page-head/page-head'
import { TeamList } from '@/components/teams/team-list'
import { useTeamList } from '@/hooks/use-teams'
import { isPage, type PageName, teamTarget } from '@/lib/nav/nav'
import { pageSearch } from '@/lib/nav/page-search'

const everyFilter = pageSearch(
  'window',
  'vs',
  'against',
  'map',
  'side',
  'player',
  'agent',
  'ability',
  'weapon',
)

export const Route = createFileRoute('/teams/')({
  validateSearch: (raw: Record<string, unknown>) => {
    const from = typeof raw.from === 'string' ? raw.from : undefined
    return {
      ...everyFilter(raw),
      ...(from && isPage(from.slice(1)) ? { from: from as `/${PageName}` } : {}),
    }
  },
  component: Teams,
})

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
  const { from, ...filters } = Route.useSearch()
  const all = useTeamList().options
  const [region, setRegion] = useState<string>()
  const regions = REGIONS.filter((r) => all.some((t) => regionOf(t.group) === r))
  const regionField: Field = {
    key: 'region',
    label: 'Region',
    any: 'All regions',
    segmented: true,
    page: true,
    values: region ? [region] : [],
    choices: regions.map((r) => ({
      value: r,
      label: r,
      note: `${all.filter((t) => regionOf(t.group) === r).length} teams`,
    })),
    onChange: (v) => setRegion(v[0]),
  }

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHead title="Choose your team" />
      <PageFilters keys={[]} extra={regions.length > 1 ? [regionField] : []} />
      <TeamList
        teams={all.filter((t) => !region || regionOf(t.group) === region)}
        onPick={(team) => navigate(teamTarget(team, from && (from.slice(1) as PageName), filters))}
      />
    </div>
  )
}
