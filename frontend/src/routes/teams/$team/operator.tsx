import { MapChoice } from '@/components/filters/map-choice'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { createFileRoute, type SearchMiddleware } from '@tanstack/react-router'
import { type PageSearch, pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ErrorCode, useMapsOperator } from '@/api/generated'
import type { FilterKey } from '@/components/filters/page-filters'
import { EmptyState } from '@/components/shared/layout/section'
import { useArrival } from '@/hooks/screen/use-arrival'
import { useTeamList } from '@/hooks/data/use-teams'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { capitalise, mapTitle, splitCsv } from '@/lib/text/format'
import { errorOf, ok } from '@/lib/query/api'
import { timingLine } from '@/components/operator/operator-data'
import { LastHoldersBlock, TiersBlock } from '@/components/operator/operator-extras'
import { GunMapBlock, GunPickBlock } from '@/components/operator/guns/gun-map'
import { GunBoard } from '@/components/operator/guns/gun-board'
import { GunHero } from '@/components/operator/guns/gun-hero'
import { NotHeld } from '@/components/operator/not-held'
import { FEW, layeredGun, useGun } from '@/components/operator/guns/use-gun-map'
import { OperatorSurvival } from '@/components/operator/operator-survival'
import { HolderBlock, HoldTimes, WeaponHero } from '@/components/operator/operator-sections'

type BoardSearch = Pick<PageSearch, 'player' | 'weapon' | 'who' | 'buy'>

const freshBoard: SearchMiddleware<BoardSearch> = ({ search, next }) => {
  const then = next(search)
  const same = then.player === search.player && then.weapon === search.weapon
  return same ? then : { ...then, who: undefined, buy: undefined }
}

export const Route = createFileRoute('/teams/$team/operator')({
  validateSearch: pageSearch(...PAGE_KEYS.operator),
  search: { middlewares: [freshBoard] },
  component: Operator,
})

function Operator() {
  const { team } = Route.useParams()
  const { window, map, side, against, agent, player, weapon } = Route.useSearch()
  const { name } = useTeamList()
  const g = useGun(team)
  const { q, held, thin, missing, o } = g
  const at = useArrival<HTMLDivElement>(missing ? undefined : weapon, 'start')
  const [who] = splitCsv(player)
  const [role] = splitCsv(agent)
  const notHeld = !!(who ?? role) && errorOf(q.data)?.code === ErrorCode.no_games_in_window
  const gun = capitalise(g.gun)
  const known = held && !thin && !missing
  const lives = known && held === 'operator'
  const layered = layeredGun(g.gun)
  const boardGun = held || map ? undefined : g.gun
  const playerFilter: FilterKey[] = layered ? ['holder'] : who ? ['onePlayer'] : []
  const spec = ok(
    useMapsOperator(
      team,
      { map: map ?? '', window, weapon: layered, opponent: against },
      { query: { enabled: !!team && !!map && !!layered } },
    ).data,
  )
  return (
    <>
      <PageHead
        sub="Choose a gun: who holds it, where they aim, where it kills."
        map={map}
        scope={scopeOf(q.data)}
        detail
        filters={
          boardGun
            ? ['map', 'onePlayer']
            : ['map', 'against', ...playerFilter, ...(map ? (['side'] as const) : [])]
        }
      />
      {notHeld ? (
        <NotHeld player={who} agent={role} gun={gun} />
      ) : (
        <Status pending={q.isPending} res={q.data} />
      )}
      {missing && (o || g.fights) && (
        <EmptyState
          what={`Too few kills with the ${capitalise(g.asked!)}`}
          why={`Under ${FEW} for ${name(team)}${map ? ` on ${mapTitle(map)}` : ''} with these filters, so there is nothing to draw.`}
        />
      )}
      {!notHeld && (o || (map && !q.isPending)) && (
        <Bento page="weapons">
          {(o || g.fights) && !missing && (
            <Tile id="answer" span={o ? (map ? 6 : 8) : 12} tall narrow="row">
              {boardGun ? (
                <GunHero team={team} gun={boardGun} window={window} player={who} />
              ) : (
                <WeaponHero
                  g={g}
                  map={map}
                  agent={agent}
                  player={who}
                  line={
                    map && spec && !agent && !player
                      ? timingLine(spec, undefined, capitalise(g.gun))
                      : undefined
                  }
                />
              )}
            </Tile>
          )}
          {o && !map && (
            <Tile id="guns" span={4} tall narrow="row">
              <div ref={at} className="scroll-mt-36 *:h-full">
                <GunPickBlock g={g} />
              </div>
            </Tile>
          )}
          {o && map && (
            <Tile id="classes" span={6} tall>
              <TiersBlock o={o} />
            </Tile>
          )}
          {o && !map && (
            <Tile id="map" span={12}>
              <MapChoice team={team} window={window} title="Fights by map" />
            </Tile>
          )}
          {map && o && (
            <Tile id="map" span={12}>
              <div ref={at} className="scroll-mt-36">
                <GunMapBlock
                  g={g}
                  team={team}
                  map={map}
                  window={window}
                  against={against}
                  side={side}
                />
              </div>
            </Tile>
          )}
          {o && known && (
            <Tile id="holder" span={6}>
              <HolderBlock o={o} gun={gun} map={map} />
            </Tile>
          )}
          {o && known && (
            <Tile id="times" span={6}>
              <HoldTimes o={o} gun={gun} side={side} pickable={!!map} />
            </Tile>
          )}
          {o && !boardGun && !map && (
            <Tile id="classes" span={lives ? 8 : 12}>
              <TiersBlock o={o} />
            </Tile>
          )}
          {o && lives && (
            <Tile id="survival" span={map ? 12 : 4}>
              <OperatorSurvival team={team} window={window} map={map} />
            </Tile>
          )}
          {o && !boardGun && known && (
            <Tile id="agents" span={12}>
              <LastHoldersBlock o={o} gun={gun} map={map} />
            </Tile>
          )}
          {o && (
            <Tile id="board" span={12}>
              <GunBoard team={team} window={window} map={map} player={who} gun={boardGun} />
            </Tile>
          )}
        </Bento>
      )}
    </>
  )
}
