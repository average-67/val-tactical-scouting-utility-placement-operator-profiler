import type { UtilityLayer } from '@/api/generated'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { useArrival } from '@/hooks/screen/use-arrival'
import { useTeamList } from '@/hooks/data/use-teams'
import { mapTitle } from '@/lib/text/format'
import { EmptyState } from '@/components/shared/layout/section'
import { PageHead, Status } from '@/components/page-head/page-head'
import { kindLabel, UtilityClass, useUtilityView } from '@/hooks/data/utility-view'
import { activeRemovals } from '@/components/utility/utility-data'
import type { SearchKey } from '@/components/utility/utility-data'
import { CombosBlock, TimeBlock } from '@/components/utility/utility-extra'
import { PictureTile } from '@/components/shared/cards/hero'
import { NoAbility, useNextSpots, UtilityHero } from '@/components/utility/utility-sections'
import { cutWords, mapAside, UtilityMapBlock } from '@/components/utility/utility-map'
import { HistoryList } from '@/components/history/history-list'
import { SpotDetail } from '@/components/spots/spot-detail'
import { FlashDuelsBlock } from '@/components/utility/flash-duels'
import { UsageBlock } from '@/components/utility/usage'
import { useSpotsView } from '@/components/spots/spots-view'

export const Route = createFileRoute('/teams/$team/utility')({
  validateSearch: pageSearch(...PAGE_KEYS.utility),
  component: Utility,
})

function useUtilityPage() {
  const v = useUtilityView()
  const spots = useSpotsView(v)
  const next = useNextSpots(v)
  const { kind } = Route.useSearch()
  const noCell = !!v.ability && !v.rowsAll.some((r) => r.ability === v.ability)
  const noKind = !!kind && kind !== UtilityClass.all && !v.rowsAll.some((r) => r.cls === kind)
  const drawable = v.base.length > 0 || noCell
  const arrived = noCell || noKind ? undefined : (v.ability ?? kind)
  const at = useArrival<HTMLDivElement>(arrived, 'start')
  const side = v.side && 'both sides'
  const whole = (v.player.length > 0 || v.agent.length > 0) && 'whole team'
  const every = v.against && 'every opponent'
  return { v, spots, next, kind, noCell, noKind, drawable, at, side, whole, every }
}

type UtilityPage = ReturnType<typeof useUtilityPage>

type DrawnPage = UtilityPage & { map: string; layer: UtilityLayer }

function NoCasts({ v, kind, noCell, noKind, drawable }: UtilityPage) {
  const { map, noMap, navigate } = v
  const { name } = useTeamList()
  const clear = (k: SearchKey) => {
    void navigate({ to: '.', search: (x) => ({ ...x, [k]: undefined }) })
  }
  const answered = v.layer && v.spotsOut && map
  return (
    <>
      {noMap &&
        ('failed' in noMap ? (
          <Status pending={false} res={noMap.failed} />
        ) : (
          <EmptyState {...noMap} />
        ))}
      {answered && (noCell || !drawable) && (
        <NoAbility v={v} map={map} remove={activeRemovals({ ...v, clear })} />
      )}
      {answered && kind && noKind && !noCell && (
        <EmptyState
          what={`No casts of ${kindLabel(kind).toLowerCase()} on ${mapTitle(map)}`}
          why={`${name(v.team)} used none of them with these filters.`}
        />
      )}
    </>
  )
}

function answerTiles({ v, next, noCell, noKind }: UtilityPage) {
  if (noKind || noCell) return null
  return [
    <Tile key="answer" id="answer" span={6} tall narrow="row">
      <UtilityHero v={v} />
    </Tile>,
    ...next.map((n, i) => (
      <Tile key={n.call.id} id={`next-${i + 1}`} span={next.length === 1 ? 6 : 3}>
        <PictureTile {...n} />
      </Tile>
    )),
  ]
}

function mapTiles({ v, map, layer, spots, noCell, noKind, at, side }: DrawnPage) {
  const { rowsAll, spotsOut } = v
  return [
    <Tile key="map" id="map" span={12}>
      <div ref={at} className="scroll-mt-36">
        <UtilityMapBlock
          v={v}
          map={map}
          spots={spots.list}
          show={spots.show}
          onShow={spots.setShow}
          band={spots.band}
          onBand={spots.setBand}
          layer={layer}
          metre={spotsOut?.metre ?? 0.008}
          abilities={rowsAll}
          grid={spotsOut?.grid}
          hover={spots.hover}
          onHover={spots.setHover}
          pin={spots.pin}
          onPin={spots.setPin}
          missing={noCell || noKind}
          aside={mapAside(side, v.player.length > 0, spots.show)}
        />
      </div>
    </Tile>,
    spots.pinned && (
      <Tile key="spot" id="spot" span={12}>
        <div className="grid gap-4">
          <SpotDetail
            s={spots.pinned}
            map={map}
            ability={spotsOut?.abilities.find(
              (a) => a.ability === spots.pinned!.ability && a.agent === spots.pinned!.agent,
            )}
          />
          <HistoryList
            team={v.team}
            window={v.window}
            opponent={v.against}
            map={map}
            games={spots.pinned.games ?? []}
            title="Maps with this cast"
          />
        </div>
      </Tile>
    ),
  ]
}

function Utility() {
  const page = useUtilityPage()
  const { v, next, drawable, side, whole, every } = page
  const { map, q, sp, layer, rowsAll } = v
  const layerAside = cutWords(side, whole)
  return (
    <>
      <PageHead
        sub="Choose an ability: where they use it, and how often."
        map={map}
        detail
        filters={['oneMap', 'against', 'player', 'agent', 'side']}
      />
      <Status
        pending={map ? q.isPending || sp.isPending : !v.ready}
        res={q.data?.status === 200 ? sp.data : q.data}
      />
      <NoCasts {...page} />
      {layer && v.spotsOut && map && drawable && (
        <Bento page="utility">
          {answerTiles(page)}
          <Tile id="combos" span={6} tall={next.length === 0}>
            <CombosBlock layer={layer} rows={rowsAll} map={map} aside={layerAside} />
          </Tile>
          {mapTiles({ ...page, map, layer })}
          <Tile id="usage" span={12}>
            <UsageBlock
              team={v.team}
              window={v.window}
              map={map}
              aside={cutWords(side, whole, every)}
            />
          </Tile>
          <Tile id="time" span={8}>
            <TimeBlock layer={layer} rows={rowsAll} map={map} aside={layerAside} />
          </Tile>
          <Tile id="flashes" span={4}>
            <FlashDuelsBlock
              team={v.team}
              window={v.window}
              aside={cutWords('all maps', side, whole, every)}
            />
          </Tile>
        </Bento>
      )}
    </>
  )
}
