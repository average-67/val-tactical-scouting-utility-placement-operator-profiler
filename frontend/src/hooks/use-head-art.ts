import { type OverviewOut, useOverview, usePlayers } from '@/api/generated'
import type { HeadPicture, Slice } from '@/lib/app/head-picture'
import { COLLAGE, picturesOf, splash } from '@/lib/game/head-art'
import { AGENTS, MAPS, portrait } from '@/lib/game/val-assets'
import { USES } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { gamesLine, tip } from '@/lib/stats/tip'
import { agentKey, capitalise, mapTitle } from '@/lib/text/format'
import { useHeadPick } from './use-head-pick'
import { useScouting, useTab, useTeamList } from './use-teams'

type MapRow = OverviewOut['maps'][number]

const SLICES = 7
const PLAIN: HeadPicture = {
  id: 'plain',
  slices: COLLAGE.map((id) => ({ id, image: splash(id) })),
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
    if (!them) return tip(mapTitle(m.map), `Won: ${gamesLine(m.maps)}`)
    const other = them.maps.find((x) => x.map === m.map)
    return tip(
      mapTitle(m.map),
      `${name(slug)}: won ${gamesLine(m.maps)}`,
      `${name(rival)}: ${other ? `won ${gamesLine(other.maps)}` : 'has not played it'}`,
    )
  }

  const slices: Slice[] = byPlayer
    ? (ok(roster.data)?.players ?? []).flatMap((p) => {
        const top = p.agents.find((a) => AGENTS.has(agentKey(a.agent)))
        if (!top) return []
        return [
          {
            id: p.name,
            image: portrait(top.agent),
            size: 'auto 150%',
            at: 'center 5%',
            tip: tip(
              capitalise(top.agent),
              top.won ? `${p.name}: won ${gamesLine(top.won)}` : p.name,
            ),
          },
        ]
      })
    : [...(ok(overview.data)?.maps ?? [])]
        .filter((m) => m.maps.total && MAPS.has(m.map))
        .sort((a, b) => b.maps.total - a.maps.total)
        .map((m) => ({
          id: m.map,
          image: splash(m.map),
          tip: record(m),
        }))
  if (!slices.length) return PLAIN
  return {
    id: slices.map((s) => s.id).join(),
    // the most played stands on the right, where the picture is whole
    slices: slices.slice(0, SLICES).reverse(),
  }
}
