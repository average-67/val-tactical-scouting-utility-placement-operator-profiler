import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { type ReactNode, useState } from 'react'
import { useMatchup, useSpots, Side, Evidence, Unit, WindowKind } from '@/api/generated'
import type { MatchupOut } from '@/api/generated'
import { AbilityIcon } from '@/components/shared/icons'
import { Block, Grid2, KpiStrip, Note, Seg, Verdict } from '@/components/shared/layout'
import { PairBars } from '@/components/shared/bars'
import { useTop } from '@/hooks/use-top'
import type { Line } from '@/components/shared/layout'
import { Hint } from '@/components/shared/hint'
import { MapImage } from '@/components/shared/map-image'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { useTeamList, useTeamOption } from '@/hooks/use-teams'
import { RateText } from '@/components/shared/rate'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { NotInData, useVersus } from '@/components/teams/team-picker'
import { biggestMark, unmatchedNote } from '@/lib/text/matchup-text'
import { rememberMyTeam } from '@/lib/teams/my-team'
import { useYourTeamOff } from '@/hooks/page-scope'
import { EmptyState } from '@/components/shared/section'
import { windowLabel } from '@/lib/nav/window'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { TeamPair } from '@/components/teams/team-tag'
import { HeadToHead } from '@/components/matchup/head-to-head'
import { Kpi } from '@/components/shared/viz'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { apart, LABEL, SHORT } from '@/lib/stats/habits'
import { abilityTitle } from '@/lib/map/layer'
import { live, makeRate, percent, solid } from '@/lib/stats/rate'
import { errorOf, ok } from '@/lib/query/api'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'

export const Route = createFileRoute('/teams/$team/matchup')({
  validateSearch: pageSearch('window', 'vs'),
  component: Matchup,
})

function Matchup() {
  const { team } = Route.useParams()
  const { vs: opponent, window: asked } = Route.useSearch()
  const { off, ready, window } = useYourTeamOff()
  const q = useMatchup(
    team,
    { opponent: opponent ?? '', window: asked },
    { query: { enabled: !!team && !!opponent } },
  )
  const m = ok(q.data)
  const err = q.data?.status === 422 ? errorOf(q.data) : undefined
  const noMaps = err?.code === 'invalid_opponent' && err.params?.reason === 'no_games_in_window'
  const { missing, title } = useVersus()
  const navigate = useNavigate()
  return (
    <>
      <PageHead
        title={title}
        sub="Head to head sets their habits and maps next to your team's, from the games both teams played in the window."
        scope={scopeOf(q.data)}
        filters={opponent ? ['vs'] : undefined}
        required={['vs']}
        labels={{ vs: 'Your team' }}
        yours
      />
      <TeamPair team={useTeamOption(team)} opponent={useTeamOption(opponent)} />
      {missing && (
        <NotInData what="there is nothing to set side by side here. The match report still works without it." />
      )}
      {!opponent && !missing && ready && (
        <NeedOpponent
          off={off}
          missing="If your team is not in the list, head to head has nothing to compare, but the match report still works."
        />
      )}
      {opponent && noMaps && window && (
        <NoMaps
          team={team}
          opponent={opponent}
          window={window}
          onWiden={() => navigate({ to: '.', search: (s) => ({ ...s, window: WindowKind.all }) })}
          onClear={() => {
            rememberMyTeam('')
            navigate({ to: '.', search: (s) => ({ ...s, vs: undefined }) })
          }}
        />
      )}
      {opponent && !noMaps && <Status pending={q.isPending} res={q.data} />}
      <HeadToHead team={team} opponent={q.data && !m ? undefined : opponent} window={asked} />
      {m && opponent && <Body m={m} team={team} opponent={opponent} window={window} />}
    </>
  )
}

type NoMapsProps = {
  team: string
  opponent: string
  window: string
  onWiden: () => void
  onClear: () => void
}

function NoMaps({ team, opponent, window, onWiden, onClear }: NoMapsProps) {
  const { name } = useTeamList()
  return (
    <EmptyState
      what={`${name(opponent)} has no maps in ${windowLabel(window)}`}
      why={`Head to head sets both teams' habits side by side, so they do not need to have met. It still needs maps from both teams in the same window, and ${name(team)} is read in ${windowLabel(window)}.`}
      remove={[
        ...(window !== WindowKind.all ? [{ label: 'Widen to All games', run: onWiden }] : []),
        { label: 'Pick another team', run: onClear },
      ]}
    />
  )
}

type SideBySideProps = {
  team: string
  opponent: string
  map: string
  window?: string
  names: [string, string]
  children?: ReactNode
}

function SideBySide({ team, opponent, map, window, names, children }: SideBySideProps) {
  const a = useSpots(team, { map, window })
  const b = useSpots(opponent, { map, window })
  const sa = ok(a.data)
  const sb = ok(b.data)
  const top = [...(sa?.spots ?? []), ...(sb?.spots ?? [])]
    .map((s) => s.rounds)
    .sort((x, y) => y.x - x.x)[0]
  const max = Math.max(1, top?.x ?? 1)
  const pts = (d?: typeof sa): MapPoint[] =>
    [...(d?.spots ?? [])]
      .sort((x, y) => y.rounds.x - x.rounds.x)
      .slice(0, 25)
      .map((s, i) => ({
        id: `${s.cell}${s.ability}${s.side}${i}`,
        u: ((s.cell % d!.grid) + 0.5) / d!.grid,
        v: (Math.floor(s.cell / d!.grid) + 0.5) / d!.grid,
        weight: s.rounds.x,
        side: s.side,
        agent: capitalise(s.agent),
        ability: s.ability,
        label: abilityTitle(s.ability),
        rate: s.rounds,
      }))
  return (
    <Card asChild className="mt-4 shadow-1 p-5">
      <section>
        <h2 className="text-base font-bold">
          <Hint
            side="right"
            tip={`The 25 most repeated spots in the chosen window, same size scale (${biggestMark(top)})`}
          >{`Where do both teams put utility on ${mapTitle(map)}?`}</Hint>
        </h2>
        {children && <div className="mt-3">{children}</div>}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {(
            [
              [names[0], sa, a],
              [names[1], sb, b],
            ] as const
          ).map(([n, d, res]) => (
            <div key={n}>
              <div className="mb-2 font-medium">{n}</div>
              {d ? (
                <MapView
                  map={map}
                  points={pts(d)}
                  unit={Unit.rounds}
                  max={max}
                  defaultMode="icons"
                  bare
                />
              ) : res.isPending ? (
                <Skeleton className="aspect-square w-full" role="status" aria-label="Loading" />
              ) : res.data && res.data.status !== 200 ? (
                <Note>{`No spots for ${n} on ${mapTitle(map)} in this window.`}</Note>
              ) : (
                <Note>No repeated spots on this map.</Note>
              )}
            </div>
          ))}
        </div>
      </section>
    </Card>
  )
}

type HoldersProps = { m: MatchupOut; names: [string, string] }

function Holders({ m, names }: HoldersProps) {
  const sides = [m.team.operator, m.opponent.operator]
    .map((o, i) => ({ who: o?.main_holder, team: names[i], hold: o?.hold }))
    .filter((x) => x.who)
  const shown = sides.filter((x) => x.hold && live(x.hold))
  return (
    <p className="mt-4 border-t border-border pt-3 text-muted-foreground">
      Operator holders: {sides.map((x) => `${x.who} (${x.team})`).join(' and ')}.{' '}
      {shown.map((x, i) => (
        <span key={x.team}>
          {i > 0 && '; '}
          {x.who} holds it in <RateText rate={x.hold!} />
        </span>
      ))}
      {shown.length > 0 && '. '}
      {shown.length < sides.length &&
        'Too few rounds to give a share' +
          (shown.length
            ? ` for ${sides
                .filter((x) => !shown.includes(x))
                .map((x) => x.who)
                .join(' and ')}`
            : '') +
          '.'}
    </p>
  )
}

type BodyProps = {
  m: MatchupOut
  team: string
  opponent: string
  window?: string
}

function Body({ m, team, opponent, window }: BodyProps) {
  const { name } = useTeamList()
  const [them, us] = [name(team), name(opponent)]
  const label = (h: MatchupOut['habits'][number]) =>
    `${SHORT[h.key]}${h.side ? `, ${sideWord(h.side)}` : ''}`
  const diffs = m.habits.filter(
    (h) => apart(h.team, h.opponent) !== 0 && h.evidence === Evidence.repeats,
  )
  const lines: Line[] = diffs.slice(0, 3).map((h) => ({
    lead: `${LABEL[h.key]}${h.side ? ` on ${sideWord(h.side)}` : ''}: ${apart(h.team, h.opponent) > 0 ? them : us} more.`,
    rest: (
      <>
        {them} <RateText rate={h.team} />, {us} <RateText rate={h.opponent} />.
      </>
    ),
  }))
  const maps = m.team.maps.map((t) => ({
    map: t.map,
    t,
    o: m.opponent.maps.find((x) => x.map === t.map),
  }))
  const edge = maps
    .filter((x) => x.o && solid(x.t.rounds) && solid(x.o.rounds))
    .sort(
      (a, b) =>
        percent(b.o!.rounds) - percent(b.t.rounds) - (percent(a.o!.rounds) - percent(a.t.rounds)),
    )[0]
  const kpis = [...diffs, ...m.habits.filter((h) => !diffs.includes(h))].slice(0, 4)
  const hits = m.counters.filter((c) => c.clear_with.length > 0)
  const hitMaps = [...new Set(hits.map((c) => c.map))]
  const sideMaps = maps.filter((x) => x.o).map((x) => x.map)
  const [pickedSide, setPickedSide] = useState<string>()
  const sideMap =
    pickedSide && sideMaps.includes(pickedSide)
      ? pickedSide
      : (hitMaps.find((x) => sideMaps.includes(x)) ?? sideMaps[0])
  const [pickedMap, setPickedMap] = useState<string>()
  const [hover, setHover] = useState<string>()
  const [pin, setPin] = useState<string>()
  const shownMap = pickedMap && hitMaps.includes(pickedMap) ? pickedMap : hitMaps[0]
  const cid = (c: MatchupOut['counters'][number]) => `${c.spot_cell}${c.ability}`
  const unmatched = unmatchedNote(m.counters.length - hits.length, m.counters.length)
  const onMap = hits.filter((c) => c.map === shownMap)
  const rows = useTop(
    hits.filter((c) => (!shownMap || c.map === shownMap) && (!pin || cid(c) === pin)),
    10,
  )
  const G = 20
  const points: MapPoint[] = onMap.map((c) => ({
    id: cid(c),
    u: ((c.spot_cell % G) + 0.5) / G,
    v: (Math.floor(c.spot_cell / G) + 0.5) / G,
    weight: c.hit.x,
    side: Side.defender,
    ability: c.ability,
    label: `${abilityTitle(c.ability)}, their defence`,
    rate: c.hit,
    tip: (
      <ul className="mt-1 space-y-0.5">
        {c.clear_with.map((n) => (
          <li key={n.ability} className="flex items-center gap-1.5 text-muted-foreground">
            <AbilityIcon ability={n.ability} size={14} />
            our {abilityTitle(n.ability).toLowerCase()}{' '}
            <span className="xn">
              {n.count.x}/{n.count.n} casts
            </span>
          </li>
        ))}
      </ul>
    ),
  }))
  return (
    <>
      <Verdict
        lines={lines}
        empty="No clear difference in habits that also carries to later games."
        image={
          edge && (
            <MapImage
              map={edge.map}
              width={400}
              height={88}
              className="h-full w-full rounded-none bg-transparent"
            />
          )
        }
      />
      <KpiStrip>
        {kpis.map((h) => (
          <Kpi
            key={`${h.key}${h.side}`}
            label={`${label(h)}: ${them}`}
            rate={h.team}
            league={h.opponent}
            baseline={us}
          />
        ))}
      </KpiStrip>
      <Grid2>
        <Block
          title="How do their habits compare?"
          sub={`${them} against ${us}, all maps, share of each habit's rounds`}
        >
          <PairBars
            names={[them, us]}
            items={m.habits.map((h) => ({
              key: `${h.key}${h.side}`,
              label: label(h),
              a: h.team,
              b: h.opponent,
            }))}
          />
        </Block>
        <Block title="Which maps favour whom?" sub="Rounds won in the window on each map">
          <PairBars
            names={[them, us]}
            items={maps.map(({ map, t, o }) => ({
              key: map,
              label: mapTitle(map),
              icon: <MapImage map={map} width={44} height={20} />,
              a: t.rounds,
              b: o?.rounds ?? makeRate(0, 0, Unit.rounds),
            }))}
          />
          {(m.team.operator?.main_holder || m.opponent.operator?.main_holder) && (
            <Holders m={m} names={[them, us]} />
          )}
        </Block>
      </Grid2>
      {sideMap && (
        <SideBySide
          team={team}
          opponent={opponent}
          map={sideMap}
          window={window}
          names={[them, us]}
        >
          {sideMaps.length > 1 && (
            <Seg
              label="Map for both teams"
              value={sideMap}
              options={sideMaps.map((x) => [x, mapTitle(x)] as const)}
              onChange={setPickedSide}
            />
          )}
        </SideBySide>
      )}
      <Card asChild className="mt-4 overflow-x-auto shadow-1 p-5">
        <section>
          <h2 className="text-base font-bold">
            <Hint
              side="right"
              tip={`${them}'s most used defence spots, and what ${us} casts within 8 m of each on attack`}
            >{`Where ${us} already plays into ${them}`}</Hint>
          </h2>
          {hitMaps.length > 1 && (
            <div className="mt-3">
              <Seg
                label="Map"
                value={shownMap ?? ''}
                options={hitMaps.map((m) => [m, mapTitle(m)] as const)}
                onChange={(m) => {
                  setPickedMap(m)
                  setPin(undefined)
                }}
              />
            </div>
          )}
          {shownMap && (
            <div className="mt-4 max-w-[520px]">
              <MapView
                map={shownMap}
                points={points}
                unit={Unit.rounds}
                defaultMode="icons"
                hover={hover}
                onHover={setHover}
                selected={pin}
                onSelect={setPin}
              />
            </div>
          )}
          {hits.length === 0 ? (
            <Note>
              None of their most used defence spots has 8 or more of our attack casts near it.
            </Note>
          ) : (
            <Table className="mt-3 min-w-[520px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Map</TableHead>
                  <TableHead>Their defence spot</TableHead>
                  <TableHead>Our attack casts near it</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.rows.map((c) => (
                  <TableRow
                    key={`${c.map}${c.spot_cell}${c.ability}`}
                    onMouseEnter={() => setHover(cid(c))}
                    onMouseLeave={() => setHover(undefined)}
                    onClick={() => setPin(pin === cid(c) ? undefined : cid(c))}
                    className={`row-live cursor-pointer align-middle ${hover === cid(c) || pin === cid(c) ? 'bg-accent' : ''}`}
                  >
                    <TableCell className="h-10">
                      <span className="flex items-center gap-2.5">
                        <MapImage map={c.map} />
                        {mapTitle(c.map)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <AbilityIcon ability={c.ability} />
                        {abilityTitle(c.ability)}: <RateText rate={c.hit} />
                      </span>
                    </TableCell>
                    <TableCell className="py-1.5">
                      <ul className="space-y-1">
                        {c.clear_with.map((n) => (
                          <li
                            key={n.ability}
                            className="flex items-center gap-2 text-muted-foreground"
                          >
                            <AbilityIcon ability={n.ability} size={18} />
                            {abilityTitle(n.ability)} <RateText rate={n.count} compact />
                            <span className="xn">casts</span>
                          </li>
                        ))}
                      </ul>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {rows.toggle}
          {unmatched && <p className="mt-3 text-label text-faint">{unmatched}</p>}
        </section>
      </Card>
    </>
  )
}
