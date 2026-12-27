import { useNavigate } from '@tanstack/react-router'
import { type OverviewOut, useOverview, usePlayers } from '@/api/generated'
import type { HeadPicture, Slice } from '@/lib/app/head-picture'
import { COLLAGE, picturesOf, splash } from '@/lib/game/head-art'
import { AGENTS, MAPS, portrait } from '@/lib/game/val-assets'
import { carry } from '@/lib/nav/carry'
import { USES } from '@/lib/nav/nav'
import { PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { shareText } from '@/lib/stats/shapes'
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
  const navigate = useNavigate()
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
  const here = !!page && (PAGE_KEYS[page] as readonly string[]).includes('map')
  const choose = (next: { map?: string; player?: string; agent?: string }) => {
    if ('map' in next) carry('map', next.map)
    void navigate({ to: '.', replace: true, search: (s) => ({ ...s, ...next }) })
  }
  if (map || agent)
    return {
      id: `${map ?? ''}|${agent ?? ''}`,
      pictures: picturesOf(map, agent),
      onPick: here
        ? () => choose({ map: undefined, player: undefined, agent: undefined })
        : undefined,
    }
  if (!slug) return PLAIN
  if ((byPlayer ? roster : overview).isPending || (rival && theirs.isPending)) return undefined
  const them = ok(theirs.data)
  const record = (m: MapRow) => {
    const won = (row: MapRow) => `won ${shareText(row.maps, 'maps')}`
    const other = them?.maps.find((x) => x.map === m.map)
    if (!them) return `${mapTitle(m.map)}, ${won(m)}`
    return `${mapTitle(m.map)}: ${name(slug)} ${won(m)}, ${name(rival)} ${other ? won(other) : 'has not played it'}`
  }

  const slices: Slice[] = byPlayer
    ? (ok(roster.data)?.players ?? []).flatMap((p) => {
        const top = p.agents.find((a) => AGENTS.has(agentKey(a.agent)))
        if (!top) return []
        const won = top.won ? `, won ${shareText(top.won, 'maps')}` : ''
        const tip = `${p.name}: ${capitalise(top.agent)}${won}`
        return [{ id: p.name, image: portrait(top.agent), size: 'auto 150%', at: 'center 5%', tip }]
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
    onPick: here ? (id) => choose(byPlayer ? { player: id } : { map: id }) : undefined,
  }
}
