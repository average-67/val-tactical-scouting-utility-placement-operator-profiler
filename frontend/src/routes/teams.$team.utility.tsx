import { PlayerFlag } from '@/components/shared/player-flag'
import { pageSearch } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { Fragment } from 'react'
import type { AbilityRow } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon } from '@/components/shared/icons'
import { Block, KpiStrip, Note, Seg, Verdict } from '@/components/shared/layout'
import type { Line } from '@/components/shared/layout'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { RateText } from '@/components/shared/rate'
import { EmptyState } from '@/components/shared/section'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { Kpi } from '@/components/shared/viz'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import { portrait } from '@/lib/game/val-assets'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import { casts, CLS_OPTIONS, classHeading, useUtilityView } from '@/hooks/utility-view'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export const Route = createFileRoute('/teams/$team/utility')({
  validateSearch: pageSearch('window', 'map', 'side', 'against', 'agent', 'player', 'ability'),
  component: Utility,
})

function Utility() {
  const v = useUtilityView()
  const {
    side,
    againstName,
    agent,
    player,
    ability,
    map,
    q,
    sp,
    layer,
    rowsAll,
    noMap,
    cls,
    setCls,
    setHover,
    pin,
    setPin,
    dot,
    setDot,
    all,
    on,
    drawn,
    navigate,
    base,
    visible,
    total,
    placed,
    top,
    sum,
  } = v
  const points: MapPoint[] = v.points.map(({ best, ...m }) => ({
    ...m,
    tip: best.length > 1 && (
      <ul className="mt-1 space-y-0.5">
        {best.slice(0, 4).map(([a, n]) => (
          <li key={a} className="flex items-center gap-1.5 text-muted-foreground">
            <AbilityIcon ability={a} size={14} />
            {abilityTitle(a)}{' '}
            <span className="xn">
              {n}/{total}
            </span>
          </li>
        ))}
      </ul>
    ),
  }))
  const lines: Line[] = v.lines.map(({ row: r, lead }) => ({
    lead,
    rest: (
      <>
        <RateText rate={r.rounds} />
        {r.median_t !== null && <>, usually {Math.round(r.median_t)} s into the live round</>}
        {r.top_player && <>, mostly {r.top_player}</>}.
      </>
    ),
  }))
  const scope = scopeOf(q.data)
  const setAbility = (a?: string) =>
    navigate({ to: '.', search: (x) => ({ ...x, ability: x.ability === a ? undefined : a }) })
  const clear = (k: 'side' | 'agent' | 'player' | 'ability') => {
    void navigate({ to: '.', search: (x) => ({ ...x, [k]: undefined }) })
  }
  const active = [
    side && { label: `Remove Side: ${capitalise(sideWord(side))}`, run: () => clear('side') },
    agent.length > 0 && {
      label: `Remove Agent: ${agent.map(capitalise).join(', ')}`,
      run: () => clear('agent'),
    },
    player.length > 0 && {
      label: `Remove Player: ${player.join(', ')}`,
      run: () => clear('player'),
    },
    ability && { label: `Remove Ability: ${abilityTitle(ability)}`, run: () => clear('ability') },
  ].filter((x): x is { label: string; run: () => void } => !!x)
  return (
    <>
      <PageHead
        scope={scopeOf(q.data)}
        filters={['against', 'map', 'side', 'agent', 'player', 'ability']}
        required={['map']}
        abilities={rowsAll
          .map((r) => ({ value: r.ability, label: abilityTitle(r.ability), count: r.rounds.x }))
          .sort((a, b) => a.label.localeCompare(b.label))}
      />
      <Status pending={false} res={q.data?.status === 200 ? sp.data : q.data} />
      {noMap && <EmptyState {...noMap} />}
      {layer && map && base.length === 0 && (
        <EmptyState
          what={
            ability && !rowsAll.some((r) => r.ability === ability)
              ? `No ${abilityTitle(ability)} cell to draw`
              : 'No ability for these filters'
          }
          why={
            ability && !rowsAll.some((r) => r.ability === ability)
              ? `${drawn ?? `${abilityTitle(ability)}: no cast in these maps.`} A cell needs 8 casts to show${againstName ? `, here over the maps against ${againstName}` : ''}.`
              : `${base.length}/${rowsAll.length} abilities on ${mapTitle(map)} match every filter above.`
          }
          remove={active}
        />
      )}
      {layer && map && base.length > 0 && (
        <>
          <Verdict
            compact
            lines={lines}
            empty={`0/${base.length} abilities here are placed often enough to name a favourite.`}
            image={
              top && (
                <img src={portrait(top.agent)} alt="" className="h-full max-h-40 object-contain" />
              )
            }
          />
          <KpiStrip>
            {placed.slice(0, 2).map((r) => (
              <Kpi
                key={r.ability}
                label={`${capitalise(r.agent)} ${abilityTitle(r.ability).toLowerCase()}: rounds with a cast`}
                rate={r.rounds}
                note={
                  r.buy_phase.n
                    ? `${r.buy_phase.x}/${r.buy_phase.n} casts in the buy phase`
                    : undefined
                }
              />
            ))}
            {!side &&
              (['attacker', 'defender'] as const).map((sd) => (
                <Kpi
                  key={sd}
                  label={`${capitalise(sideWord(sd))} casts in marked cells`}
                  rate={casts(
                    sum((c) => c.side === sd),
                    total,
                  )}
                />
              ))}
          </KpiStrip>
          <p className="mt-2 text-label text-faint">
            {[
              scope ? `${scope.played} maps on ${mapTitle(map)}` : mapTitle(map),
              againstName && `against ${againstName}`,
            ]
              .filter(Boolean)
              .join(', ')}
            : the map and the list count the same casts.
            {drawn && ` ${drawn}`}
          </p>
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div data-attn="utility-map" className="min-w-0 [&>section]:h-full">
              <Block
                title="Where do they cast from?"
                sub="Where the caster stood, not where the ability landed; cells with 8 or more casts. Size is the casts there, hover or focus a row of the list to light its casts; tap one to keep only its casts"
              >
                {ability && points.length === 0 ? (
                  <EmptyState
                    what={`No ${abilityTitle(ability)} cell to draw`}
                    why={`${drawn ?? (rowsAll.some((r) => r.ability === ability) ? `${abilityTitle(ability)}: too few casts to publish a count.` : `${abilityTitle(ability)}: no cast in these maps.`)} A cell needs 8 casts to show${againstName ? `, here over the maps against ${againstName}` : ''}.`}
                    remove={[
                      {
                        label: `Remove Ability: ${abilityTitle(ability)}`,
                        run: () => setAbility(undefined),
                      },
                    ]}
                  />
                ) : (
                  <MapView
                    map={map}
                    points={points}
                    unit="casts"
                    grid={layer.grid}
                    side={side ?? 'both'}
                    onSide={(s) =>
                      navigate({
                        to: '.',
                        search: (x) => ({ ...x, side: s === 'both' ? undefined : s }),
                      })
                    }
                    hover={dot}
                    lit={on}
                    onHover={setDot}
                    selected={pin}
                    onSelect={setPin}
                    max={Math.max(1, ...all.map((c) => c.count))}
                    defaultMode="heat"
                    className="max-w-[720px]"
                  />
                )}
                {player.length > 0 && (
                  <p className="mt-3 text-label text-faint">
                    With a player chosen, the list keeps abilities that player has cast at a listed
                    spot, so it can miss some. The map still draws every cast of those abilities,
                    because the map data does not record who cast.
                  </p>
                )}
              </Block>
            </div>
            <div data-attn="utility-list" className="min-w-0 [&>section]:h-full">
              <Block
                title="Which abilities do they use?"
                sub="Placed utility first. Rounds with a cast, out of all their rounds on the map; click a row to filter the map. In buy phase: casts before the round goes live, out of the ability's casts. Median, live: seconds after the buy phase, with the casts behind it. The name under each ability: who cast it most."
              >
                <div className="mb-4">
                  <Seg
                    label="Class"
                    value={cls}
                    options={CLS_OPTIONS as unknown as readonly (readonly [string, string])[]}
                    onChange={setCls}
                  />
                </div>
                {pin && (
                  <p className="mb-3 text-label text-muted-foreground">
                    Showing the abilities cast in the pinned cell.{' '}
                    <button
                      type="button"
                      className="text-accent-text hover:underline"
                      onClick={() => setPin(undefined)}
                    >
                      Show all
                    </button>
                  </p>
                )}
                {visible.length === 0 ? (
                  <Note>No ability for this filter.</Note>
                ) : (
                  <div className="max-h-[640px] overflow-auto">
                    <Table className="sm:table-fixed">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Ability, by</TableHead>
                          <TableHead className="w-[7rem] pl-3 text-right">
                            Rounds with a cast
                          </TableHead>
                          <TableHead className="w-[7rem] pl-3 text-right max-sm:hidden">
                            In buy phase
                          </TableHead>
                          <TableHead className="w-[4.5rem] pl-3 text-right max-sm:hidden">
                            Median, live
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {visible.map((r: AbilityRow, i) => (
                          <Fragment key={r.ability}>
                            {(i === 0 || visible[i - 1].cls !== r.cls) && (
                              <TableRow key={`h-${r.cls}`} className="border-0">
                                <TableCell
                                  colSpan={4}
                                  className="pt-3 pb-1 text-label font-medium text-faint"
                                >
                                  {classHeading(r.cls)?.[1]}
                                  {classHeading(r.cls)?.[2] && (
                                    <span className="font-normal normal-case">
                                      , {classHeading(r.cls)?.[2]}
                                    </span>
                                  )}
                                </TableCell>
                              </TableRow>
                            )}
                            <TableRow
                              onMouseEnter={() => setHover(r.ability)}
                              onMouseLeave={() => setHover(undefined)}
                              onClick={() => setAbility(r.ability)}
                              className={cn(
                                'cursor-pointer hover:bg-accent',
                                (on === r.ability || ability === r.ability) && 'bg-accent',
                              )}
                            >
                              <TableCell className="py-1.5">
                                <button
                                  type="button"
                                  aria-label={`Filter by ${abilityTitle(r.ability)}`}
                                  aria-pressed={ability === r.ability}
                                  onFocus={() => setHover(r.ability)}
                                  onBlur={() => setHover(undefined)}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setAbility(r.ability)
                                  }}
                                  className="flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring"
                                >
                                  <AgentIcon name={capitalise(r.agent)} size={22} />
                                  <AbilityIcon ability={r.ability} size={20} />
                                  <span className="block min-w-0 truncate">
                                    {abilityTitle(r.ability)}
                                  </span>
                                </button>
                                {r.top_player && (
                                  <span className="block truncate pl-[52px] text-caption text-muted-foreground">
                                    <PlayerFlag handle={r.top_player} />
                                    {r.top_player}
                                  </span>
                                )}
                              </TableCell>
                              <TableCell className="pl-3 text-right">
                                <RateText rate={r.rounds} compact />
                              </TableCell>
                              <TableCell className="pl-3 text-right max-sm:hidden">
                                <RateText rate={r.buy_phase} compact />
                              </TableCell>
                              <TableCell className="pl-3 text-right max-sm:hidden">
                                {r.median_t === null ? (
                                  <Tip tip="Under 2 maps">
                                    <span className="text-faint">none</span>
                                  </Tip>
                                ) : (
                                  <>
                                    <span className="xn">{Math.round(r.median_t)} s</span>
                                    <span className="block xn">
                                      {r.timed.x}/{r.timed.n}
                                    </span>
                                  </>
                                )}
                              </TableCell>
                            </TableRow>
                          </Fragment>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </Block>
            </div>
          </div>
        </>
      )}
    </>
  )
}
