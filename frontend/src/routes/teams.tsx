import { createFileRoute, useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import type { Field } from '@/components/scout/filter-panel'
import { PageFilters } from '@/components/scout/page-filters'
import { PageHead } from '@/components/scout/page-head'
import { TeamList } from '@/components/scout/team-list'
import { useTeamList } from '@/components/scout/use-teams'

export const Route = createFileRoute('/teams')({ component: Teams })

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
  const search = useSearch({ from: '__root__' })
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
    choices: regions.map((r) => ({ value: r, label: r, note: `${all.filter((t) => regionOf(t.group) === r).length} teams` })),
    onChange: (v) => setRegion(v[0]),
  }

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHead title="Choose your team" />
      <PageFilters keys={[]} extra={regions.length > 1 ? [regionField] : []} />
      <TeamList teams={all.filter((t) => !region || regionOf(t.group) === region)} onPick={(team) => navigate({ to: '/', search: { team, window: search.window } })} />
    </div>
  )
}
