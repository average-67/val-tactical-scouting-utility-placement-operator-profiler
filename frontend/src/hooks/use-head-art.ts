import { type OverviewOut, useOverview, usePlayers } from '@/api/generated'
import type { HeadPicture, Slice } from '@/lib/app/head-picture'
import { COLLAGE, picturesOf, still } from '@/lib/game/head-art'
import { AGENTS, agentImage, MAPS } from '@/lib/game/val-assets'
import { USES } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { pairCard, shareCard } from '@/lib/stats/tip-cards'
import { agentKey, capitalise, mapTitle } from '@/lib/text/format'
import { useHeadPick } from './use-head-pick'
import { useScouting, useTab, useTeamList } from './use-teams'

type MapRow = OverviewOut['maps'][number]

const SLICES = 7
const WON = 'Maps won'
const NONE = { count: 0, total: 0 }
const PLAIN: HeadPicture = {
  id: 'plain',
  slices: COLLAGE.map((id) => ({ id, image: still(id) })),
}

/** The banner: the picked map and agent, else a slice for each of the team's own maps (on Players, its players); nothing while they load. */
export function useHeadArt(): HeadPicture | undefined {
  const { slug = '', window, search } = useScouting()
  const page = useTab()
  const { map, agent } = useHeadPick()
  const byPlayer = page === 'players'
  const { name } = useTeamList()
  const rival = (page && USES[page].vs && search.vs) || ''
  const overview = useOverview(slug, { window }, { query: { enabled: !!slug } })
  const theirs = useOverview(rival, { window }, { query: { enabled: !!rival } })
  const roster = usePlayers(
    slug,
    { window, map: search.map },
    { query: { enabled: !!slug && byPlayer } },
  )
  if (map || agent) return { id: `${map ?? ''}|${agent ?? ''}`, pictures: picturesOf(map, agent) }
  if (!slug || page === 'match') return PLAIN
  if ((byPlayer ? roster : overview).isPending || (rival && theirs.isPending)) return undefined
  const them = ok(theirs.data)
  const record = (m: MapRow) => {
    if (!them) return shareCard(mapTitle(m.map), m.maps, { sub: WON })
    const other = them.maps.find((x) => x.map === m.map)?.maps ?? NONE
    const sides = [
      { name: name(slug), share: m.maps },
      { name: name(rival), share: other },
    ]
    return pairCard(mapTitle(m.map), sides, { sub: WON })
  }

  const slices: Slice[] = byPlayer
    ? (ok(roster.data)?.players ?? []).flatMap((p) => {
        const top = p.agents.find((a) => AGENTS.has(agentKey(a.agent)))
        if (!top) return []
        return [
          {
            id: p.name,
            image: agentImage(top.agent),
            tip: top.won
              ? shareCard(capitalise(top.agent), top.won, { sub: `${p.name}, maps won` })
              : { title: capitalise(top.agent), sub: p.name },
          },
        ]
      })
    : [...(ok(overview.data)?.maps ?? [])]
        .filter((m) => m.maps.total && MAPS.has(m.map))
        .sort((a, b) => b.maps.total - a.maps.total)
        .map((m) => ({
          id: m.map,
          image: still(m.map),
          tip: record(m),
        }))
  if (!slices.length) return PLAIN
  return {
    id: slices.map((s) => s.id).join(),
    // the most played stands on the right, where the picture is whole
    slices: slices.slice(0, SLICES).reverse(),
  }
}
