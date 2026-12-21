import { useSideSearch } from '@/components/map/use-side-search'
import { pageSearch } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/section'
import { Block } from '@/components/shared/layout'
import { MapCards } from '@/components/map/map-cards'
import { useCarry } from '@/lib/nav/carry'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { abilityTitle } from '@/lib/map/layer'
import { useUtilityView } from '@/hooks/utility-view'
import { activeRemovals } from '@/components/utility/utility-data'
import type { SearchKey } from '@/components/utility/utility-data'
import { CombosBlock, StackedBlock, TimeBlock } from '@/components/utility/utility-extra'
import {
  NoAbility,
  utilityFields,
  UtilityKpis,
  UtilityListBlock,
  UtilityMapBlock,
} from '@/components/utility/utility-sections'
import { HistoryList } from '@/components/history/history-list'
import { MapArrows } from '@/components/map/map-arrows'
import { SpotDetail } from '@/components/spots/spot-detail'
import { SpotsKpis, SpotsListBlock, SpotsVerdict } from '@/components/spots/spots-sections'
import { kpiSpots } from '@/components/spots/spots-data'
import { OwnersBlock, SmokeStackBlock, SpreadBlock } from '@/components/spots/spot-widgets'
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
  const setAbility = (a?: string) =>
    navigate({ to: '.', search: (x) => ({ ...x, ability: x.ability === a ? undefined : a }) })
  const clear = (k: SearchKey) => {
    void navigate({ to: '.', search: (x) => ({ ...x, [k]: undefined }) })
  }
  const remove = activeRemovals({ ...v, clear })
  const spots = useSpotsView(v, clear)
  return (
    <>
      <PageHead
        sub="Where their utility lands on one map: where they cast from, where it flies and who sets it up."
        defaultWindow="all"
        scope={scopeOf(q.data)}
        artMap={map}
        map={map}
        filters={['against', 'map', 'side', 'agent', 'player', 'ability']}
        extra={utilityFields(v)}
        abilities={rowsAll
          .map((r) => ({
            value: r.ability,
            label: abilityTitle(r.ability),
            note: `${r.rounds.count}/${r.rounds.total} rounds`,
          }))
          .sort((a, b) => a.label.localeCompare(b.label))}
      />
      <Status pending={false} res={q.data?.status === 200 ? sp.data : q.data} />
      {noMap && <EmptyState {...noMap} />}
      {!map && !noMap && (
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
      {layer && map && base.length === 0 && <NoAbility v={v} map={map} remove={remove} />}
      {layer && map && base.length > 0 && (
        <>
          <UtilityKpis v={v} />
          <div className="mt-(--g) grid items-start gap-(--g) xl:grid-cols-2">
            <UtilityMapBlock
              v={v}
              map={map}
              layer={layer}
              onSide={onSide}
              setAbility={setAbility}
              aim={<MapArrows marks={spots.arrows} dots={spots.dots} />}
            />
            <UtilityListBlock v={v} />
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
          <div className="mt-(--g) grid items-start gap-(--g) lg:grid-cols-3">
            <StackedBlock layer={layer} rows={rowsAll} />
            <TimeBlock layer={layer} />
            <CombosBlock layer={layer} rows={rowsAll} />
          </div>
          {spots.kept.length > 0 && (
            <>
              <SpotsVerdict kept={spots.kept} />
              <SpotsKpis spots={kpiSpots(spots.kept)} />
              <div className="mt-(--g)">
                <SpotsListBlock
                  map={map}
                  total={spots.spots.length}
                  list={spots.list}
                  rows={spots.shown.rows}
                  toggle={spots.shown.toggle}
                  agent={v.agent}
                  onAgent={(a) =>
                    navigate({
                      to: '.',
                      search: (x) => ({ ...x, agent: v.agent.includes(a) ? undefined : a }),
                    })
                  }
                  hover={spots.hover}
                  onHover={spots.setHover}
                  pin={spots.pin}
                  onPin={spots.setPin}
                  remove={spots.remove}
                />
              </div>
            </>
          )}
          <div className="mt-(--g) grid items-start gap-(--g) xl:grid-cols-2">
            <OwnersBlock spots={spots.kept} />
            <SpreadBlock spots={spots.kept} />
            <SmokeStackBlock layer={layer} />
            <FlashDuelsBlock team={v.team} window={v.window} />
          </div>
        </>
      )}
    </>
  )
}
