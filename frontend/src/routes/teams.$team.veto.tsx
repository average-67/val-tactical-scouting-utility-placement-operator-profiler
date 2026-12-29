import { Bento, Tile } from '@/components/shared/bento'
import { createFileRoute } from '@tanstack/react-router'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { withoutMap } from '@/lib/nav/without-map'
import { useCounters, useOverview, useVeto, useVetoPlan } from '@/api/generated'
import { VetoWho } from '@/api/generated'
import type { Flag, MapReadiness, NextMap, VetoOut, VetoPlanOut } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { live } from '@/lib/stats/shapes'
import { MAPS } from '@/lib/game/val-assets'
import { type First, inOurWords, turnsOf } from '@/lib/veto/room'
import { splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import {
  AfterLostMapBlock,
  banFlags,
  NotesHeldBlock,
  OpponentBansBlock,
} from '@/components/veto/veto-extra'
import { useSeriesTiles, useVetoTiles } from '@/components/veto/veto-answer'
import { AfterCard, MapsBlock, OrderBlock } from '@/components/veto/veto-sections'

export const Route = createFileRoute('/teams/$team/veto')({
  validateSearch: pageSearch(...PAGE_KEYS.veto),
  search: withoutMap,
  component: Veto,
})

function Veto() {
  const { team } = Route.useParams()
  const { vs: opponent, window: asked, gone, first = VetoWho.team, chosen } = Route.useSearch()
  const goneMaps = splitCsv(gone).filter((m) => MAPS.has(m))
  const veto = useVeto(team, { window: asked })
  const [one, two] = first === VetoWho.team ? [team, opponent] : [opponent, team]
  const plan = useVetoPlan(
    one ?? '',
    { opponent: two ?? '', window: asked, gone: goneMaps },
    { query: { enabled: !!team && !!opponent } },
  )
  const own = useVetoPlan(
    team,
    { opponent: opponent ?? '', window: asked, gone: [] },
    { query: { enabled: !!team && !!opponent } },
  )
  const flags = ok(useCounters(team, { window: asked }).data)?.flags ?? []
  const overview = ok(useOverview(team, { window: asked }).data)
  const v = ok(veto.data)
  const p = ok(plan.data)
  const loading = veto.isPending || (!!opponent && plan.isPending)
  return (
    <>
      <PageHead
        sub="Which maps to expect, and in what order."
        scope={scopeOf(veto.data)}
        filters={[]}
      />
      <Status pending={loading} res={veto.data} />
      {v && !loading && (
        <Body
          v={v}
          p={p}
          planFailed={!!opponent && !!plan.data && plan.data.status !== 200}
          opponent={opponent}
          team={team}
          window={asked}
          gone={goneMaps}
          first={first}
          chosen={chosen}
          flags={flags}
          lost={overview?.between_maps.after_lost_map_pick ?? []}
          notes={ok(own.data)?.readiness ?? []}
        />
      )}
    </>
  )
}

type BodyProps = {
  v: VetoOut
  p?: VetoPlanOut
  planFailed: boolean
  opponent?: string
  team: string
  gone: string[]
  first: First
  chosen?: string
  lost: NextMap[]
  notes: MapReadiness[]
  window?: string
  flags: Flag[]
}

function Body(props: BodyProps) {
  const { v, p, planFailed, opponent, team, gone, first, chosen, lost, notes, flags, window } =
    props
  const pool = p?.pool?.length ? p.pool : (v.pool ?? [])
  const turns = turnsOf(pool, gone, first)
  const order = inOurWords(p?.order, first)
  const habit = useVetoTiles({ team, window, veto: v })
  const series = useSeriesTiles({
    team,
    opponent: opponent ?? '',
    window,
    turns,
    plan: order,
    veto: v.maps,
  })
  const answer = series ?? habit
  const noted = !!opponent && notes.some((m) => live(m.lines_held))
  const followed = lost.some((p) => p.rate.count > 1)
  const banned = banFlags(flags).length > 0
  return (
    <Bento page="maps">
      {answer.map((tile, i) => (
        <Tile
          key={tile.key}
          id={i ? `map-${i + 1}` : 'answer'}
          span={i ? 4 : answer.length > 1 ? 8 : 12}
          tall={!i || answer.length === 2}
          narrow={i ? undefined : 'row'}
        >
          {tile}
        </Tile>
      ))}
      <Tile id="room" span={opponent ? 8 : 12} tall={!!opponent}>
        <OrderBlock
          p={p}
          planFailed={planFailed}
          opponent={opponent}
          team={team}
          window={window}
          pool={pool}
          maps={v.maps}
          turns={turns}
          plan={order}
          gone={gone}
          first={first}
        />
      </Tile>
      {opponent && (
        <>
          <Tile id="gone" span={4} tall={!banned}>
            <AfterCard rows={v.after.filter((a) => live(a.rate))} />
          </Tile>
          <Tile id="against" span={4}>
            <OpponentBansBlock flags={flags} />
          </Tile>
        </>
      )}
      <Tile id="rates" span={12}>
        <MapsBlock maps={v.maps} chosen={chosen} />
      </Tile>
      {!opponent && (
        <>
          <Tile id="against" span={4}>
            <OpponentBansBlock flags={flags} />
          </Tile>
          <Tile id="gone" span={banned ? 8 : 12}>
            <AfterCard rows={v.after.filter((a) => live(a.rate))} />
          </Tile>
        </>
      )}
      {opponent && (
        <Tile id="notes" span={followed ? 6 : 12}>
          <NotesHeldBlock maps={notes} />
        </Tile>
      )}
      <Tile id="lost" span={noted ? 6 : 12}>
        <AfterLostMapBlock picks={lost} />
      </Tile>
    </Bento>
  )
}
