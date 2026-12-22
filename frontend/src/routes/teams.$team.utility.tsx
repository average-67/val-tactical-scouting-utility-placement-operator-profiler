import { useSideSearch } from '@/components/map/use-side-search'
import { pageSearch } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/section'
import { Block, Grid2 } from '@/components/shared/layout'
import { MapCards } from '@/components/map/map-cards'
import { useCarry } from '@/lib/nav/carry'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { useUtilityView } from '@/hooks/utility-view'
import { activeRemovals } from '@/components/utility/utility-data'
import type { SearchKey } from '@/components/utility/utility-data'
import { CombosBlock, TimeBlock } from '@/components/utility/utility-extra'
import { NoAbility, utilityFields, UtilityVerdict } from '@/components/utility/utility-sections'
import { UtilityMapBlock } from '@/components/utility/utility-map'
import { HistoryList } from '@/components/history/history-list'
import { SpotDetail } from '@/components/spots/spot-detail'
import { FlashDuelsBlock } from '@/components/utility/flash-duels'
import { useSpotsView } from '@/components/spots/spots-view'

export const Route = createFileRoute('/teams/$team/utility')({
  validateSearch: pageSearch('window', 'map', 'side', 'against', 'agent', 'player', 'ability'),
  component: Utility,
})

function Utility() {
  const v = useUtilityView()
  const onSide = useSideSearch()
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
        defaultWindow="all"
        scope={scopeOf(q.data)}
        artMap={map}
        map={map}
        filters={['against', 'agent', 'player']}
        extra={utilityFields(v)}
      />
      <Status
        pending={map ? q.isPending || sp.isPending : !v.ready}
        res={q.data?.status === 200 ? sp.data : q.data}
      />
      {noMap && <EmptyState {...noMap} />}
      {!map && !noMap && v.ready && (
        <Block
          title="Pick a map"
          sub="Where utility lands only reads on one map. Most played first"
          className="mt-(--g)"
        >
          <MapCards
            maps={[...v.played].filter(([, n]) => n).map(([m]) => m)}
            played={v.played}
            onPick={(m) => {
              useCarry.getState().set('map', m)
              void navigate({ to: '.', search: (x) => ({ ...x, map: m }) })
            }}
          />
        </Block>
      )}
      {layer && v.spotsOut && map && base.length === 0 && (
        <NoAbility v={v} map={map} remove={remove} />
      )}
      {layer && v.spotsOut && map && base.length > 0 && (
        <>
          <UtilityVerdict v={v} />
          <div className="mt-(--g)">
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
              onSide={onSide}
            />
          </div>
          {spots.pinned && (
            <div className="mt-(--g)">
              <SpotDetail
                s={spots.pinned}
                ability={v.spotsOut?.abilities.find(
                  (a) => a.ability === spots.pinned!.ability && a.agent === spots.pinned!.agent,
                )}
              />
              <HistoryList
                team={v.team}
                window={v.window}
                map={map}
                spot={spots.pinned.cell}
                ability={spots.pinned.ability}
                title="Maps with this cast"
              />
            </div>
          )}
          <div className="mt-(--g)">
            <TimeBlock layer={layer} rows={rowsAll} />
          </div>
          <Grid2>
            <CombosBlock layer={layer} rows={rowsAll} />
            <FlashDuelsBlock team={v.team} window={v.window} />
          </Grid2>
        </>
      )}
    </>
  )
}
