import { Bento, Tile } from '@/components/shared/layout/bento'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { useArrival } from '@/hooks/screen/use-arrival'
import { useTeamList } from '@/hooks/data/use-teams'
import { mapTitle } from '@/lib/text/format'
import { EmptyState } from '@/components/shared/layout/section'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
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

function Utility() {
  const v = useUtilityView()
  const { map, q, sp, layer, rowsAll, noMap, navigate, base } = v
  const clear = (k: SearchKey) => {
    void navigate({ to: '.', search: (x) => ({ ...x, [k]: undefined }) })
  }
  const remove = activeRemovals({ ...v, clear })
  const spots = useSpotsView(v)
  const next = useNextSpots(v)
  const { kind } = Route.useSearch()
  const { name } = useTeamList()
  const noCell = !!v.ability && !rowsAll.some((r) => r.ability === v.ability)
  const noKind = !!kind && kind !== UtilityClass.all && !rowsAll.some((r) => r.cls === kind)
  const drawable = base.length > 0 || noCell
  const arrived = noCell || noKind ? undefined : (v.ability ?? kind)
  const at = useArrival<HTMLDivElement>(arrived, 'start')
  const side = v.side && 'both sides'
  const whole = (v.player.length > 0 || v.agent.length > 0) && 'whole team'
  const every = v.against && 'every opponent'
  const layerAside = cutWords(side, whole)
  return (
    <>
      <PageHead
        sub="Choose an ability: where they use it, and how often."
        scope={scopeOf(q.data)}
        map={map}
        detail
        filters={['oneMap', 'against', 'player', 'agent', 'side']}
      />
      <Status
        pending={map ? q.isPending || sp.isPending : !v.ready}
        res={q.data?.status === 200 ? sp.data : q.data}
      />
      {noMap &&
        ('failed' in noMap ? (
          <Status pending={false} res={noMap.failed} />
        ) : (
          <EmptyState {...noMap} />
        ))}
      {layer && v.spotsOut && map && (noCell || !drawable) && (
        <NoAbility v={v} map={map} remove={remove} />
      )}
      {layer && v.spotsOut && map && noKind && !noCell && (
        <EmptyState
          what={`No casts of ${kindLabel(kind).toLowerCase()} on ${mapTitle(map)}`}
          why={`${name(v.team)} used none of them with these filters.`}
        />
      )}
      {layer && v.spotsOut && map && drawable && (
        <Bento page="utility">
          {!noKind && !noCell && (
            <Tile id="answer" span={6} tall narrow="row">
              <UtilityHero v={v} />
            </Tile>
          )}
          {!noKind &&
            !noCell &&
            next.map((n, i) => (
              <Tile key={n.call.id} id={`next-${i + 1}`} span={next.length === 1 ? 6 : 3}>
                <PictureTile {...n} />
              </Tile>
            ))}
          <Tile id="combos" span={6} tall={next.length === 0}>
            <CombosBlock layer={layer} rows={rowsAll} map={map} aside={layerAside} />
          </Tile>
          <Tile id="map" span={12}>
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
                metre={v.spotsOut?.metre ?? 0.008}
                abilities={rowsAll}
                grid={v.spotsOut?.grid}
                hover={spots.hover}
                onHover={spots.setHover}
                pin={spots.pin}
                onPin={spots.setPin}
                missing={noCell || noKind}
                aside={mapAside(side, v.player.length > 0, spots.show)}
              />
            </div>
          </Tile>
          {spots.pinned && (
            <Tile id="spot" span={12}>
              <div className="grid gap-4">
                <SpotDetail
                  s={spots.pinned}
                  map={map}
                  ability={v.spotsOut?.abilities.find(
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
          )}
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
