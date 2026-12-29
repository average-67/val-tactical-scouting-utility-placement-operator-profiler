import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/section'
import { Block, Grid2 } from '@/components/shared/layout'
import { MapSwitch } from '@/components/map/map-switch'
import { MapCards } from '@/components/map/map-cards'
import { usePickMap } from '@/hooks/use-pick'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { kindLabel, UtilityClass, useUtilityView } from '@/hooks/utility-view'
import { activeRemovals } from '@/components/utility/utility-data'
import type { SearchKey, UtilityView } from '@/components/utility/utility-data'
import { CombosBlock, TimeBlock } from '@/components/utility/utility-extra'
import { NoAbility, UtilityVerdict } from '@/components/utility/utility-sections'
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

type PickAMapProps = { v: UtilityView; onPick: (map?: string) => void }

function PickAMap({ v, onPick }: PickAMapProps) {
  const { kind } = Route.useSearch()
  const asked = kind && v.cls !== UtilityClass.all && `${kindLabel(v.cls)}: which`
  return (
    <>
      <Block
        mark="pin"
        title={`${asked || 'Which'} map do you want to see?`}
        lead="Most played first."
        sub="Where utility lands only makes sense on one map."
        className="mt-(--g)"
      >
        <MapCards
          maps={[...v.played].filter(([, n]) => n).map(([m]) => m)}
          played={v.played}
          onPick={onPick}
        />
      </Block>
      <div className="mt-(--g)">
        <UsageBlock team={v.team} window={v.window} />
      </div>
    </>
  )
}

function Utility() {
  const v = useUtilityView()
  const pickMap = usePickMap()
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
        filters={['against', 'player', 'agent', 'side']}
      />
      {map && v.ready && (
        <MapSwitch
          played={v.played}
          map={map}
          onPick={pickMap}
          noAll="Utility is drawn as spots on a map, and a spot only makes sense on one map."
        />
      )}
      <Status
        pending={map ? q.isPending || sp.isPending : !v.ready}
        res={q.data?.status === 200 ? sp.data : q.data}
      />
      {noMap && <EmptyState {...noMap} />}
      {!map && !noMap && v.ready && <PickAMap v={v} onPick={pickMap} />}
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
                opponent={v.against}
                map={map}
                games={spots.pinned.games ?? []}
                title="Maps with this cast"
              />
            </div>
          )}
          <div className="mt-(--g)">
            <UsageBlock team={v.team} window={v.window} map={map} />
          </div>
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
