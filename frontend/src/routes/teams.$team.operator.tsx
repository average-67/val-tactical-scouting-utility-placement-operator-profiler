import { createFileRoute, type SearchMiddleware } from '@tanstack/react-router'
import { type PageSearch, pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ErrorCode, type OperatorOut, useMapsOperator } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { MapSwitch } from '@/components/map/map-switch'
import { MapCards } from '@/components/map/map-cards'
import { EmptyState } from '@/components/shared/section'
import { carry } from '@/lib/nav/carry'
import { usePageMap } from '@/hooks/page-scope'
import { useArrival } from '@/hooks/use-arrival'
import { useNoMap } from '@/hooks/use-no-map'
import { useTeamList } from '@/hooks/use-teams'
import { useMapLinks, usePickMap } from '@/hooks/use-pick'
import { scopeOf } from '@/lib/nav/scope'
import { capitalise, mapTitle, splitCsv } from '@/lib/text/format'
import { errorOf, ok } from '@/lib/query/api'
import { gunLine } from '@/components/operator/fights-data'
import { timingLine } from '@/components/operator/operator-data'
import { AgentSelectBlock, TiersBlock } from '@/components/operator/operator-extras'
import { GunMapBlock, GunPickBlock } from '@/components/operator/gun-map'
import { GunBoard } from '@/components/operator/gun-board'
import { GunBuys } from '@/components/operator/gun-buys'
import { ALL, FEW, layeredGun, useGun } from '@/components/operator/use-gun-map'
import { Block, Grid2, Verdict } from '@/components/shared/layout'
import { NotHeld } from '@/components/operator/not-held'
import { HolderBlock, OperatorVerdict } from '@/components/operator/operator-sections'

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
  const { window, map, side, against, agent, player, all, weapon } = Route.useSearch()
  const { name } = useTeamList()
  const navigate = Route.useNavigate()
  const open = !!map || !!all
  const g = useGun(team)
  const { q, held, thin, missing } = g
  const at = useArrival<HTMLDivElement>(missing ? undefined : weapon, 'start')
  const o = open ? g.o : undefined
  const { played, ready } = usePageMap(against)
  const noMap = useNoMap('Weapons', team, window, against, map)
  const pickMap = usePickMap()
  const mapLink = useMapLinks()
  const pickAll = () => {
    carry('map')
    void navigate({ search: (s) => ({ ...s, map: undefined, all: true }) })
  }
  const [who] = splitCsv(player)
  const [role] = splitCsv(agent)
  const notHeld = open && !!(who ?? role) && errorOf(q.data)?.code === ErrorCode.no_games_in_window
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
          !open
            ? ['against']
            : boardGun
              ? ['onePlayer']
              : ['against', ...(layered ? (['holder'] as const) : []), 'side']
        }
      />
      {open && ready && <MapSwitch played={played} map={map} onPick={pickMap} onAll={pickAll} />}
      {notHeld ? (
        <NotHeld player={who} agent={role} gun={gun} />
      ) : (
        <Status pending={open ? q.isPending && !map : !ready} res={open ? q.data : undefined} />
      )}
      {noMap && !open && <EmptyState {...noMap} />}
      {!open && !noMap && ready && (
        <Block
          mark="pin"
          title="Which map do you want to see?"
          lead="Most played first."
          sub="One map also shows where they aim, wait and kill."
          className="mt-(--g)"
        >
          <MapCards
            maps={[...played].filter(([, n]) => n).map(([m]) => m)}
            played={played}
            selected="none"
            all={[...played.values()].reduce<number>((sum, n) => sum + (n ?? 0), 0)}
            linkOf={mapLink}
          />
        </Block>
      )}
      {open && missing && (
        <EmptyState
          what={`Too few kills with the ${capitalise(g.asked!)}`}
          why={`Under ${FEW} for ${name(team)}${map ? ` on ${mapTitle(map)}` : ''} with these filters, so there is nothing to draw.`}
        />
      )}
      {map && !held && !missing && g.fights && (
        <Verdict
          line={gunLine(g.kills, g.gun === ALL ? undefined : g.gun, map, g.fights.ranges)}
          empty="No gun kills on this map in this window."
        />
      )}
      {o && held && thin && !missing && <Rare o={o} gun={gun} map={map} />}
      {o && held && !thin && !missing && (
        <OperatorVerdict
          o={o}
          gun={gun}
          agent={agent}
          player={who}
          lead={map && spec && !agent && !player ? timingLine(spec, o.main_holder, gun) : undefined}
        />
      )}
      {open && (
        <div className="mt-(--g) grid gap-(--g)">
          <div ref={at} className="min-w-0 scroll-mt-36">
            {map && (o || q.isPending) && (
              <div data-attn="operator-map">
                <GunMapBlock
                  g={g}
                  team={team}
                  map={map}
                  window={window}
                  against={against}
                  side={side}
                />
              </div>
            )}
            {o && !map && <GunPickBlock g={g} />}
          </div>
          {o && held && !thin && !missing && (
            <HolderBlock o={o} gun={gun} weapon={held} side={side} map={map} />
          )}
        </div>
      )}
      {o && !boardGun && (
        <Grid2>
          {held && !thin && !missing && <AgentSelectBlock o={o} gun={gun} map={map} />}
          <TiersBlock o={o} />
        </Grid2>
      )}
      {open && (
        <div className="mt-(--g) grid gap-(--g)">
          <GunBoard team={team} window={window} map={map} player={who} gun={boardGun} />
          <GunBuys team={team} window={window} map={map} />
        </div>
      )}
    </>
  )
}

const Rare = ({ o, gun, map }: { o: OperatorOut; gun: string; map?: string }) => (
  <Verdict
    line={{
      lead: `The ${gun} is rare here.`,
      rest: `Held in ${o.hold.attacker.count + o.hold.defender.count} of ${o.hold.attacker.total + o.hold.defender.total} rounds${map ? ` on ${mapTitle(map)}` : ''}, too few to say who holds it and where.`,
    }}
    empty=""
  />
)
