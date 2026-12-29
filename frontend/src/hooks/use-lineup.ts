import { usePlayers } from '@/api/generated'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { useLinks } from './use-links'
import { usePageSearch, useRouteTeam } from './use-teams'

export function useLineup(of?: string) {
  const here = useRouteTeam() ?? ''
  const { window = WindowKind.all } = usePageSearch()
  const links = useLinks(of)
  const lineup = ok(usePlayers(of ?? here, { window }).data)?.players ?? []
  return {
    lineup,
    player: (name: string, map?: string) =>
      lineup.some((p) => p.name === name) ? links.player(name, map) : undefined,
  }
}
