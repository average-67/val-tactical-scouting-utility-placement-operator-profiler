import { Bento, Tile } from '@/components/shared/layout/bento'
import { createFileRoute } from '@tanstack/react-router'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { withoutMap } from '@/lib/nav/without-map'
import { useCounters, useOverview, useVeto } from '@/api/generated'
import type { Flag, NextMap, VetoOut } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { live } from '@/lib/stats/shapes'
import { ok } from '@/lib/query/api'
import { AfterLostMapBlock, banFlags, OpponentBansBlock } from '@/components/veto/veto-extra'
import { useVetoTiles } from '@/components/veto/veto-answer'
import { MapSidesBlock } from '@/components/veto/map-sides'
import { AfterCard, MapsBlock } from '@/components/veto/veto-sections'

export const Route = createFileRoute('/teams/$team/maps')({
  validateSearch: pageSearch(...PAGE_KEYS.maps),
  search: withoutMap,
  component: Maps,
})

function Maps() {
  const { team } = Route.useParams()
  const { window: asked, chosen } = Route.useSearch()
  const veto = useVeto(team, { window: asked })
  const flags = ok(useCounters(team, { window: asked }).data)?.flags ?? []
  const overview = ok(useOverview(team, { window: asked }).data)
  const v = ok(veto.data)
  return (
    <>
      <PageHead
        sub="Which maps they ban and pick, and what they choose when one is gone."
        scope={scopeOf(veto.data)}
        filters={[]}
      />
      <Status pending={veto.isPending} res={veto.data} />
      {v && (
        <Body
          v={v}
          team={team}
          window={asked}
          chosen={chosen}
          flags={flags}
          lost={overview?.between_maps.after_lost_map_pick ?? []}
        />
      )}
    </>
  )
}

type BodyProps = {
  v: VetoOut
  team: string
  window?: string
  chosen?: string
  flags: Flag[]
  lost: NextMap[]
}

function Body({ v, team, window, chosen, flags, lost }: BodyProps) {
  const answer = useVetoTiles({ team, window, veto: v })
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
      <Tile id="rates" span={12}>
        <MapsBlock maps={v.maps} chosen={chosen} />
      </Tile>
      <Tile id="sides" span={12}>
        <MapSidesBlock sides={v.sides ?? []} />
      </Tile>
      <Tile id="against" span={4}>
        <OpponentBansBlock flags={flags} />
      </Tile>
      <Tile id="gone" span={banned ? 8 : 12}>
        <AfterCard rows={v.after.filter((a) => live(a.rate))} />
      </Tile>
      <Tile id="lost" span={12}>
        <AfterLostMapBlock picks={lost} />
      </Tile>
    </Bento>
  )
}
