import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useOperator, useMapsOperator } from '@/api/generated'
import type { BuyKind, OperatorOut, Weapon } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { Block, KpiStrip, Note, Verdict } from '@/components/shared/layout'
import { SideDot, WeaponImage } from '@/components/shared/icons'
import { useTop } from '@/hooks/use-top'
import type { Line } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { MIN_HELD, WEAPONS } from '@/lib/game/weapons'
import { useWeaponRounds } from '@/hooks/use-weapon-rounds'
import { RateText } from '@/components/shared/rate'
import { live } from '@/lib/stats/rate'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { useTeamList } from '@/hooks/use-teams'
import { Kpi } from '@/components/shared/viz'
import { BUY, mapTitle, capitalise } from '@/lib/text/format'
import { usePin } from '@/hooks/use-pin'
import { portrait } from '@/lib/game/val-assets'
import { apart } from '@/lib/stats/habits'
import { cells } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/operator')({
  validateSearch: pageSearch('window', 'map', 'side', 'against', 'weapon'),
  component: Operator,
})

const STANCE = {
  forward: 'Holder forward',
  held_back: 'Holder held back',
  none: 'No position',
} as const
const LAYERED: Weapon[] = ['operator', 'outlaw', 'judge']

function Operator() {
  const { team } = Route.useParams()
  const { window, map, side, against, weapon = 'operator' } = Route.useSearch()
  const q = useOperator(team, { window, map, weapon, opponent: against })
  const o = ok(q.data)
  const drawn = map ?? [...(o?.by_map ?? [])].sort((a, b) => b.hold.x - a.hold.x)[0]?.map
  return (
    <>
      <PageHead
        artMap={drawn}
        scope={scopeOf(q.data)}
        filters={['weapon', 'against', 'map', 'side']}
      />
      <Status pending={q.isPending} res={q.data} />
      {o && o.hold.attacker.x + o.hold.defender.x < MIN_HELD && (
        <NoWeapon o={o} team={team} window={window} map={map} weapon={weapon} against={against} />
      )}
      {o && o.hold.attacker.x + o.hold.defender.x >= MIN_HELD && (
        <Body
          o={o}
          team={team}
          window={window}
          map={map}
          side={side}
          weapon={weapon}
          against={against}
        />
      )}
    </>
  )
}

function NoWeapon({
  o,
  team,
  window,
  map,
  weapon,
  against,
}: {
  o: OperatorOut
  team: string
  window?: string
  map?: string
  weapon: Weapon
  against?: string
}) {
  const navigate = useNavigate()
  const rounds = useWeaponRounds(team, { window, map, against })
  const teamName = useTeamList().name
  const name = teamName(team)
  const againstName = against && teamName(against)
  const gun = capitalise(weapon)
  const best = WEAPONS.filter((w) => w !== weapon).sort(
    (a, b) => (rounds[b]?.held ?? 0) - (rounds[a]?.held ?? 0),
  )[0]
  const bestRounds = rounds[best]
  const go = (patch: Record<string, string | undefined>) =>
    navigate({ to: '.', search: (s) => ({ ...s, ...patch }) })
  const held =
    o.hold.attacker.hidden || o.hold.defender.hidden
      ? 'too few rounds to publish'
      : `${o.hold.attacker.x + o.hold.defender.x}/${o.hold.attacker.n + o.hold.defender.n} rounds`
  return (
    <section
      aria-label={`No ${gun} data`}
      className="mt-10 max-w-xl rounded-lg border border-border bg-card p-5 shadow-1"
    >
      <WeaponImage weapon={weapon} width={120} />
      <h2 className="mt-3 text-section font-semibold">
        Too few {gun} rounds for {name}
      </h2>
      <p className="mt-1 text-muted-foreground">
        Held in {held}
        {against ? ` against ${againstName}` : ''}
        {map ? ` on ${mapTitle(map)}` : ''} ({o.scope.played}{' '}
        {o.scope.played === 1 ? 'map' : 'maps'}). The page needs {MIN_HELD}+ held rounds to say who
        holds it and where.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {bestRounds && bestRounds.held >= MIN_HELD && (
          <button
            type="button"
            onClick={() => go({ weapon: best === 'operator' ? undefined : best })}
            className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring"
          >
            Show the {capitalise(best)}: held in {bestRounds.held}/{bestRounds.of} rounds
          </button>
        )}
        {against && (
          <button
            type="button"
            onClick={() => go({ against: undefined })}
            className="rounded-md border border-border bg-card px-4 py-2 font-medium hover:border-brand focus-visible:outline-2 focus-visible:outline-ring"
          >
            Remove Against: {againstName}
          </button>
        )}
        {map && (
          <button
            type="button"
            onClick={() => go({ map: undefined })}
            className="rounded-md border border-border bg-card px-4 py-2 font-medium hover:border-brand focus-visible:outline-2 focus-visible:outline-ring"
          >
            Remove Map: {mapTitle(map)}
          </button>
        )}
      </div>
    </section>
  )
}

function Body({
  o,
  team,
  window,
  map,
  side,
  weapon,
  against,
}: {
  o: OperatorOut
  team: string
  window?: string
  map?: string
  side?: 'attacker' | 'defender'
  weapon: Weapon
  against?: string
}) {
  const gun = capitalise(weapon)
  const navigate = useNavigate()
  const holderAgent = (o.by_agent ?? [])
    .filter((a) => live(a.held))
    .sort((a, b) => b.held.x - a.held.x)[0]
  const byMap = [...o.by_map].sort((a, b) => b.hold.x - a.hold.x)
  const shownMap = map ?? byMap[0]?.map
  const lines: Line[] = []
  if (o.main_holder && o.hold.attacker.x + o.hold.defender.x > 0)
    lines.push({
      lead: `${o.main_holder} is their main ${gun} holder.`,
      rest: (
        <>
          On defence <RateText rate={o.hold.defender} />, on attack{' '}
          <RateText rate={o.hold.attacker} />.
        </>
      ),
    })
  const w = apart(o.won_with, o.won_without)
  if (w !== 0)
    lines.push({
      lead: w > 0 ? `They win more with the ${gun}.` : `They win less with the ${gun}.`,
      rest: (
        <>
          With <RateText rate={o.won_with} />, without <RateText rate={o.won_without} />.
        </>
      ),
    })
  const d = apart(o.opening_duels, o.league_opening_duels)
  if (d !== 0)
    lines.push({
      lead:
        d > 0
          ? `Their ${gun} wins more opening duels than the league.`
          : `Their ${gun} wins fewer opening duels than the league.`,
      rest: (
        <>
          <RateText rate={o.opening_duels} /> against <RateText rate={o.league_opening_duels} />.
        </>
      ),
    })
  const maps = useTop(byMap, 10)
  const buys = (Object.keys(BUY) as BuyKind[]).flatMap((b) =>
    o.by_buy[b] ? [{ key: b, label: BUY[b], rate: o.by_buy[b]! }] : [],
  )
  const hl = side === 'attacker' ? 'a' : side === 'defender' ? 'd' : undefined
  const kpis = [
    {
      label: `Rounds won with the ${gun}`,
      rate: o.won_with,
      league: o.won_without,
      against: 'rounds without',
    },
    {
      label: 'Opening duels won by the holder',
      rate: o.opening_duels,
      league: o.league_opening_duels,
    },
    { label: 'Maps where it changed hands', rate: o.changes_hands },
    {
      label: 'Rounds with a mid-round pickup',
      rate: o.pickups,
      note:
        !o.pickups_precise || o.pickups_precise.hidden
          ? undefined
          : `${o.pickups_precise.x}/${o.pickups_precise.n} ${o.pickups_precise.unit} with a known pickup spot`,
    },
  ].flatMap((k) => (k.rate ? [{ ...k, rate: k.rate }] : []))
  return (
    <>
      <Verdict
        compact
        lines={lines}
        empty={`No clear ${gun} pattern: little holding, or no clear gap in wins or opening duels.`}
        image={
          holderAgent ? (
            <img
              src={portrait(holderAgent.agent)}
              alt=""
              className="h-full max-h-40 object-contain"
            />
          ) : (
            <WeaponImage weapon={weapon} width={320} />
          )
        }
      />
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div data-attn="operator-map" className="min-w-0">
          <Timing
            team={team}
            window={window}
            map={shownMap}
            side={side}
            weapon={weapon}
            against={against}
            mode="map"
            chosen={!!map}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Block
            title="Who holds it?"
            sub="Main holder over the window, from the buy phase of each round"
          >
            <div className="flex items-center gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-section font-semibold">
                {(o.main_holder ?? '?').slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <div className="text-section font-semibold">{o.main_holder ?? 'Nobody'}</div>
                {holderAgent && (
                  <div className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
                    <AgentIcon name={capitalise(holderAgent.agent)} size={20} /> {gun} rounds on{' '}
                    {capitalise(holderAgent.agent)}: <RateText rate={holderAgent.held} />
                  </div>
                )}
              </div>
              <span className="ml-auto hidden sm:block">
                <WeaponImage weapon={weapon} width={150} />
              </span>
            </div>
            <div className="mt-5 border-t border-border pt-4">
              <BarList
                hl={hl}
                refName="none"
                onPick={(k) =>
                  navigate({
                    to: '.',
                    search: (x) => ({
                      ...x,
                      side:
                        x.side === (k === 'a' ? 'attacker' : 'defender')
                          ? undefined
                          : k === 'a'
                            ? 'attacker'
                            : 'defender',
                    }),
                  })
                }
                items={[
                  {
                    key: 'a',
                    label: 'Attack',
                    icon: <SideDot side="attacker" />,
                    rate: o.hold.attacker,
                  },
                  {
                    key: 'd',
                    label: 'Defence',
                    icon: <SideDot side="defender" />,
                    rate: o.hold.defender,
                  },
                ]}
              />
              {buys.length > 0 && <BarList refName="none" items={buys} />}
            </div>
            {!!o.by_agent?.length && (
              <div className="mt-5 border-t border-border pt-4">
                <div className="mb-2 text-label text-muted-foreground">
                  On which agent: share of the rounds they held it
                </div>
                <BarList
                  refName="none"
                  items={(o.by_agent ?? []).map((a) => ({
                    key: a.agent,
                    label: capitalise(a.agent),
                    icon: <AgentIcon name={capitalise(a.agent)} size={20} />,
                    rate: a.held,
                  }))}
                />
              </div>
            )}
          </Block>
          <div data-attn="operator-timing" className="min-w-0 flex-1 [&>section]:h-full">
            <Timing
              team={team}
              window={window}
              map={shownMap}
              side={side}
              weapon={weapon}
              against={against}
              mode="timing"
            />
          </div>
        </div>
      </div>
      {(() => {
        const tiles = kpis.filter((k) => !k.rate.hidden).map((k) => <Kpi key={k.label} {...k} />)
        return tiles.length > 2 ? (
          <KpiStrip>{tiles}</KpiStrip>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-4">{tiles}</div>
        )
      })()}
      {kpis.some((k) => k.rate.hidden) && (
        <p className="mt-2 text-label text-faint">
          Too few rounds to publish:{' '}
          {kpis
            .filter((k) => k.rate.hidden)
            .map((k) => k.label.toLowerCase())
            .join(', ')}
          .
        </p>
      )}
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
        <Block
          title={`Does the ${gun} pay off?`}
          sub="Share of rounds won; the tick marks the comparison (rounds without it, or the league)"
        >
          <BarList
            items={[
              { key: 'with', label: 'Won with it', rate: o.won_with, ref: o.won_without },
              { key: 'without', label: 'Won without it', rate: o.won_without },
              {
                key: 'duel',
                label: 'Opening duels won',
                rate: o.opening_duels,
                ref: o.league_opening_duels,
              },
              ...(o.pickups_precise
                ? [{ key: 'pick', label: 'Known pickup spot', rate: o.pickups_precise }]
                : []),
            ]}
            refName="comparison"
          />
        </Block>
        <Block
          title="Which maps do they hold it on?"
          sub={`Rounds with the ${gun} held, most rounds first; click a map to show it above`}
        >
          <BarList
            hl={shownMap}
            refName="none"
            onPick={(m) =>
              navigate({ to: '.', search: (s) => ({ ...s, map: s.map === m ? undefined : m }) })
            }
            items={maps.rows.map((m) => ({
              key: m.map,
              label: mapTitle(m.map),
              icon: <MapImage map={m.map} width={44} height={20} />,
              rate: m.hold,
            }))}
          />
          {maps.toggle}
        </Block>
      </div>
    </>
  )
}

function Timing({
  team,
  window,
  map,
  side,
  weapon,
  against,
  mode,
  chosen,
}: {
  team: string
  window?: string
  map?: string
  side?: 'attacker' | 'defender'
  weapon: Weapon
  against?: string
  mode: 'map' | 'timing'
  chosen?: boolean
}) {
  const q = useMapsOperator(
    team,
    { map: map ?? '', window, weapon, opponent: against },
    { query: { enabled: !!team && !!map } },
  )
  const gun = capitalise(weapon)
  const fwd = weapon === 'odin' ? 'set-up spot' : 'forward'
  const t = ok(q.data)
  const navigate = useNavigate()
  const [hover, setHover] = usePin([team, window, map, weapon, against])
  const [pin, setPin] = usePin([team, window, map, weapon, against])
  const all = t ? cells(t.layer) : []
  const total = all.reduce((n, c) => n + c.count, 0)
  const points: MapPoint[] = all.map((c) => ({
    id: `${c.u},${c.v},${c.side}`,
    u: c.u,
    v: c.v,
    weight: c.count,
    of: total,
    side: c.side,
    label: `${gun} holder`,
  }))
  const empty = !map ? (
    <Note>Choose a map.</Note>
  ) : q.data && q.data.status !== 200 ? (
    <Note>No {gun} positions on this map in this window.</Note>
  ) : null
  const noLayer = !LAYERED.includes(weapon) && (
    <Note>Too few {gun} rounds to place on the map; the timing below still counts them.</Note>
  )
  if (mode === 'timing')
    return (
      <Block
        title="When is the holder forward?"
        sub={`${map ? mapTitle(map) : ''}: share of rounds the holder stood past the nearest plant site toward the attackers, by time after the buy phase; the tick marks half`}
      >
        {empty}
        {t && (
          <BarList
            refName="half"
            items={t.windows.map((w) => ({
              key: String(w.start_s),
              label: w.rate.thin
                ? 'few rounds'
                : w.stance === 'forward'
                  ? fwd
                  : w.stance === 'held_back'
                    ? 'held back'
                    : 'no position',
              rate: w.rate,
              ref: 50,
              hint: `${w.rate.thin ? 'Few rounds' : w.stance === 'forward' && weapon === 'odin' ? 'Holder on a set-up spot' : STANCE[w.stance]}. `,
              icon: (
                <span className="w-[4.5rem] shrink-0 text-muted-foreground">
                  {w.start_s}–{w.end_s} s
                </span>
              ),
            }))}
          />
        )}
      </Block>
    )
  return (
    <Block
      title={
        map ? `Where does the ${gun} stand on ${mapTitle(map)}?` : `Where does the ${gun} stand?`
      }
      sub="Holder positions in the first 100 s of the round, cells with 8 or more positions; pick a map in the filters or in the list below"
      className="h-full"
    >
      {map && !chosen && (
        <p className="mb-2 text-label text-muted-foreground">
          Their most held map. The numbers on this page count all maps.
        </p>
      )}
      {empty ?? noLayer}
      {t && map && LAYERED.includes(weapon) && (
        <MapView
          map={map}
          unit="positions"
          grid={t.layer.grid}
          points={points}
          defaultMode="heat"
          side={side ?? 'both'}
          onSide={(s) =>
            navigate({ to: '.', search: (x) => ({ ...x, side: s === 'both' ? undefined : s }) })
          }
          hover={hover}
          onHover={setHover}
          selected={pin}
          onSelect={setPin}
          className="max-w-[720px]"
        />
      )}
    </Block>
  )
}
