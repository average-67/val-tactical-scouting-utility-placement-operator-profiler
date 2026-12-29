import { Bento, Tile } from '@/components/shared/bento'
import { createFileRoute, type SearchMiddleware } from '@tanstack/react-router'
import { type PageSearch, pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { useMapsOperator } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { capitalise, splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import { timingLine } from '@/components/operator/operator-data'
import { AgentSelectBlock, TiersBlock } from '@/components/operator/operator-extras'
import { GunMapBlock, GunPickBlock } from '@/components/operator/gun-map'
import { GunBoard } from '@/components/operator/gun-board'
import { layeredGun, useGun } from '@/components/operator/use-gun-map'
import { OperatorSurvival } from '@/components/operator/operator-survival'
import { HolderBlock, WeaponHero } from '@/components/operator/operator-sections'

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
  const { window, map, side, against, agent, player } = Route.useSearch()
  const g = useGun(team)
  const { q, held, thin, o } = g
  const [who] = splitCsv(player)
  const gun = capitalise(g.gun)
  const layered = layeredGun(g.gun)
  const boardGun = held || map ? undefined : g.gun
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
        sub="Pick a gun to see who holds it, where they aim and where it kills."
        map={map}
        scope={scopeOf(q.data)}
        detail
        filters={
          boardGun
            ? ['map', 'onePlayer']
            : ['map', 'against', ...(layered ? (['holder'] as const) : []), 'side']
        }
      />
      <Status pending={q.isPending && !map} res={q.data} />
      {(o || map) && (
        <Bento page="weapons">
          {(o || g.fights) && (
            <Tile id="answer" span={o ? 8 : 12} tall narrow="row">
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
            </Tile>
          )}
          {o && !map && (
            <Tile id="guns" span={4} tall narrow="row">
              <GunPickBlock g={g} />
            </Tile>
          )}
          {o && map && (
            <Tile id="classes" span={4} tall>
              <TiersBlock o={o} />
            </Tile>
          )}
          {map && (o || q.isPending) && (
            <Tile id="map" span={12}>
              <GunMapBlock
                g={g}
                team={team}
                map={map}
                window={window}
                against={against}
                side={side}
              />
            </Tile>
          )}
          {o && held && !thin && (
            <Tile id="holder" span={12}>
              <HolderBlock o={o} gun={gun} side={side} />
            </Tile>
          )}
          {o && !boardGun && held && !thin && (
            <Tile id="agents" span={5}>
              <AgentSelectBlock o={o} gun={gun} />
            </Tile>
          )}
          {o && !boardGun && !map && (
            <Tile id="classes" span={7}>
              <TiersBlock o={o} />
            </Tile>
          )}
          {o && held === 'operator' && !thin && (
            <Tile id="survival" span={4}>
              <OperatorSurvival team={team} window={window} map={map} />
            </Tile>
          )}
          {o && (
            <Tile id="board" span={held === 'operator' && !thin ? 8 : 12}>
              <GunBoard team={team} window={window} map={map} player={who} gun={boardGun} />
            </Tile>
          )}
        </Bento>
      )}
    </>
  )
}
