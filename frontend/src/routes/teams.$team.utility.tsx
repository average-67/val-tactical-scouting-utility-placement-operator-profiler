import { useSideSearch } from '@/components/map/use-side-search'
import { pageSearch } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/section'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { abilityTitle } from '@/lib/map/layer'
import { useUtilityView } from '@/hooks/utility-view'
import { activeRemovals } from '@/components/utility/utility-data'
import type { SearchKey } from '@/components/utility/utility-data'
import { CombosBlock, StackedBlock, TimeBlock } from '@/components/utility/utility-extra'
import {
  NoAbility,
  UtilityChips,
  UtilityKpis,
  UtilityListBlock,
  UtilityMapBlock,
  UtilityVerdict,
} from '@/components/utility/utility-sections'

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
  return (
    <>
      <PageHead
        scope={scopeOf(q.data)}
        artMap={map}
        map={map}
        artWait={!map && !noMap}
        filters={['against', 'map', 'side', 'agent', 'player', 'ability']}
        required={['map']}
        abilities={rowsAll
          .map((r) => ({ value: r.ability, label: abilityTitle(r.ability), count: r.rounds.count }))
          .sort((a, b) => a.label.localeCompare(b.label))}
      />
      <Status pending={false} res={q.data?.status === 200 ? sp.data : q.data} />
      {noMap && <EmptyState {...noMap} />}
      {layer && map && base.length === 0 && <NoAbility v={v} map={map} remove={remove} />}
      {layer && map && base.length > 0 && (
        <>
          <UtilityVerdict v={v} />
          <UtilityChips v={v} />
          <UtilityKpis v={v} />
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <UtilityMapBlock
              v={v}
              map={map}
              layer={layer}
              onSide={onSide}
              setAbility={setAbility}
            />
            <UtilityListBlock v={v} />
          </div>
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
            <StackedBlock layer={layer} rows={rowsAll} />
            <TimeBlock layer={layer} />
            <CombosBlock layer={layer} rows={rowsAll} />
          </div>
        </>
      )}
    </>
  )
}
