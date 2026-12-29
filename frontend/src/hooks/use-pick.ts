import { useNavigate } from '@tanstack/react-router'
import { usePageSearch, useRouteTeam, useTab } from '@/hooks/use-teams'
import { carry } from '@/lib/nav/carry'
import { type Go, staysInTab } from '@/lib/nav/go'
import { teamTarget } from '@/lib/nav/nav'
import type { PageSearch } from '@/lib/nav/page-search'

type PickKey = Exclude<keyof PageSearch, 'all' | 'first'>

export function usePick(key: PickKey = 'agent') {
  const navigate = useNavigate()
  const pick = usePageSearch()[key]
  const setPick = (v?: string) =>
    navigate({ to: '.', search: (s) => ({ ...s, [key]: v || undefined }), replace: true })
  return { pick, setPick, toggle: (v: string) => setPick(pick === v ? undefined : v) }
}

type Options<T extends string> = readonly (readonly [T, string])[]

export function useChoice<T extends string>(
  key: PickKey,
  options: Options<T>,
  usual: T = options[0][0],
) {
  const { pick, setPick } = usePick(key)
  const value = options.find(([v]) => v === pick)?.[0] ?? usual
  return [value, (v: T) => void setPick(v === usual ? undefined : v)] as const
}

export function usePickMap() {
  const navigate = useNavigate()
  return (map?: string) => {
    carry('map', map)
    void navigate({ to: '.', search: (s) => ({ ...s, map, all: undefined }) })
  }
}

export function useMapLinks() {
  const team = useRouteTeam() ?? ''
  const tab = useTab()
  const search = usePageSearch()
  return (map?: string): Go => ({
    ...teamTarget(team, tab === 'start' ? undefined : tab, {
      ...search,
      map,
      all: map ? undefined : true,
    }),
    onClick: (e) => staysInTab(e) && carry('map', map),
  })
}
