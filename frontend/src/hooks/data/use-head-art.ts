import { type OverviewOut, type Player, useOverview, usePlayers } from '@/api/generated'
import type { HeadPicture, Slice } from '@/lib/app/head-picture'
import { COLLAGE, picturesOf, still } from '@/lib/game/head-art'
import { AGENTS, agentImage, MAPS } from '@/lib/game/val-assets'
import { USES } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { pairCard, shareCard } from '@/lib/stats/tip-cards'
import { agentKey, capitalise, mapTitle } from '@/lib/text/format'
import { useHeadPick } from '@/hooks/address/use-head-pick'
import { useScouting, useTab, useTeamList } from './use-teams'

type MapRow = OverviewOut['maps'][number]

const SLICES = 7
const WON = 'Maps won'
const NONE = { count: 0, total: 0 }
const PLAIN: HeadPicture = {
  id: 'plain',
  slices: COLLAGE.map((id) => ({ id, image: still(id) })),
}

type Versus = { names: readonly [string, string]; maps: MapRow[] }

function mapTip(m: MapRow, versus?: Versus) {
  if (!versus) return shareCard(mapTitle(m.map), m.maps, { sub: WON })
  const [us, them] = versus.names
  const other = versus.maps.find((x) => x.map === m.map)?.maps ?? NONE
  const sides = [
    { name: us, share: m.maps },
    { name: them, share: other },
  ]
  return pairCard(mapTitle(m.map), sides, { sub: WON })
}

const mapSlices = (maps: MapRow[], versus?: Versus): Slice[] =>
  maps
    .filter((m) => m.maps.total && MAPS.has(m.map))
    .sort((a, b) => b.maps.total - a.maps.total)
    .map((m) => ({ id: m.map, image: still(m.map), tip: mapTip(m, versus) }))

const playerSlices = (players: Player[]): Slice[] =>
  players.flatMap((p) => {
    const top = p.agents.find((a) => AGENTS.has(agentKey(a.agent)))
    if (!top) return []
    const title = capitalise(top.agent)
    const tip = top.won
      ? shareCard(title, top.won, { sub: `${p.name}, maps won` })
      : { title, sub: p.name }
    return [{ id: p.name, image: agentImage(top.agent), tip }]
  })

type HeadAsk = {
  slug: string
  rival: string
  window: string
  map?: string
  byPlayer: boolean
}

function useHeadAnswers({ slug, rival, window, map, byPlayer }: HeadAsk) {
  const overview = useOverview(slug, { window }, { query: { enabled: !!slug } })
  const theirs = useOverview(rival, { window }, { query: { enabled: !!rival } })
  const roster = usePlayers(slug, { window, map }, { query: { enabled: !!slug && byPlayer } })
  const pending = (byPlayer ? roster : overview).isPending || (!!rival && theirs.isPending)
  return { overview, theirs, roster, pending }
}

export function useHeadArt(): HeadPicture | undefined {
  const { slug = '', window, search } = useScouting()
  const page = useTab()
  const { map, agent } = useHeadPick()
  const byPlayer = page === 'players'
  const { name } = useTeamList()
  const rival = (page && USES[page].vs && search.vs) || ''
  const asked = { slug, rival, window, map: search.map, byPlayer }
  const { overview, theirs, roster, pending } = useHeadAnswers(asked)
  if (map) return { id: `${map ?? ''}|${agent ?? ''}`, pictures: picturesOf(map, agent) }
  if (!slug || page === 'match') return PLAIN
  if (pending) return undefined
  const them = ok(theirs.data)
  const versus = them && { names: [name(slug), name(rival)] as const, maps: them.maps }
  const slices = byPlayer
    ? playerSlices(ok(roster.data)?.players ?? [])
    : mapSlices(ok(overview.data)?.maps ?? [], versus)
  if (!slices.length) return PLAIN
  return {
    id: slices.map((s) => s.id).join(),
    slices: slices.slice(0, SLICES).reverse(),
  }
}
