import { Bento, Tile } from '@/components/shared/bento'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/section'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { useUtilityView } from '@/hooks/utility-view'
import { activeRemovals } from '@/components/utility/utility-data'
import type { SearchKey } from '@/components/utility/utility-data'
import { CombosBlock, TimeBlock } from '@/components/utility/utility-extra'
import { NoAbility, UtilityHero } from '@/components/utility/utility-sections'
import { UtilityMapBlock } from '@/components/utility/utility-map'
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
  return (
    <>
      <PageHead
        sub="Pick an ability to see where they use it and how often."
        scope={scopeOf(q.data)}
        map={map}
        detail
        filters={['oneMap', 'against', 'player', 'agent', 'side']}
      />
      <Status
        pending={map ? q.isPending || sp.isPending : !v.ready}
        res={q.data?.status === 200 ? sp.data : q.data}
      />
      {noMap && <EmptyState {...noMap} />}
      {layer && v.spotsOut && map && base.length === 0 && (
        <NoAbility v={v} map={map} remove={remove} />
      )}
      {layer && v.spotsOut && map && base.length > 0 && (
        <Bento page="utility">
          <Tile id="answer" span={8} tall narrow="row">
            <UtilityHero v={v} />
          </Tile>
          <Tile id="combos" span={4}>
            <CombosBlock layer={layer} rows={rowsAll} />
          </Tile>
          <Tile id="flashes" span={4}>
            <FlashDuelsBlock team={v.team} window={v.window} />
          </Tile>
          <Tile id="map" span={12}>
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
            />
          </Tile>
          {spots.pinned && (
            <Tile id="spot" span={12}>
              <div className="grid gap-4">
                <SpotDetail
                  s={spots.pinned}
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
            <UsageBlock team={v.team} window={v.window} map={map} />
          </Tile>
          <Tile id="time" span={12}>
            <TimeBlock layer={layer} rows={rowsAll} />
          </Tile>
        </Bento>
      )}
    </>
  )
}
