import { useState } from 'react'
import { Side, useSpike } from '@/api/generated'
import type { SpikeMap, SpikeSide } from '@/api/generated'
import { HeatMap } from '@/components/map/heat-map'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { IconShares } from '@/components/shared/icon-shares'
import { Block, Note, Seg, SubHead } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { MapImage } from '@/components/shared/map-image'
import { Table } from '@/components/ui/table'
import { PlaceList } from '@/components/shared/place-list'
import { Share } from '@/components/shared/share'
import { Stack } from '@/components/shared/stack'
import { heatCells } from '@/lib/map/heat'
import { useChoice, usePickMap } from '@/hooks/use-pick'
import { ok } from '@/lib/query/api'
import { GREY_UNDER, isSmall, live, percentOf, shareText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, shareTip, tip } from '@/lib/stats/tip'
import { capitalise, mapTitle } from '@/lib/text/format'

const SIDES = [
  [Side.attacker, 'They plant'],
  [Side.defender, 'Planted on them'],
] as const

const letter = (site: string) => site[0]

const SITE_FILL: Record<string, string> = {
  A: 'bg-chart-1 text-primary-foreground',
  B: 'bg-chart-2 text-background',
  C: 'bg-chart-5 text-background',
}

const SITE_MARK: Record<string, string> = { A: 'bg-chart-1', B: 'bg-chart-2', C: 'bg-chart-5' }

type SpikeBlockProps = { team: string; window?: string; map?: string }

export function SpikeBlock({ team, window, map }: SpikeBlockProps) {
  const [side, setSide] = useChoice('spike', SIDES)
  const s = ok(useSpike(team, { window }).data)
  if (!s) return null
  const rows = s.maps.filter((m) => !map || m.map === map)
  const one = map ? rows[0]?.sides.find((x) => x.side === side) : undefined
  return (
    <Block
      mark="spike"
      title={map ? `Spike plants on ${mapTitle(map)}` : 'Spike plants'}
      sub="Rounds with a plant, the site it went down on, and the rounds this team won after it: on attack they held it, on defence they took the site back."
      lead="Which site, when, and who wins after it."
      controls={<Seg label="Spike" value={side} options={SIDES} onChange={setSide} />}
    >
      {map ? (
        one && one.planted.count > 0 ? (
          <OneMap key={side} map={map} s={one} />
        ) : (
          <Note>No plant with a place recorded on {mapTitle(map)} in this window.</Note>
        )
      ) : (
        <AllMaps maps={rows} side={side} />
      )}
    </Block>
  )
}

const wonText = (s: SpikeSide) =>
  s.side === Side.attacker ? 'Won after planting' : 'Took the site back'

function OneMap({ map, s }: { map: string; s: SpikeSide }) {
  const [hover, setHover] = useState<string>()
  const cells = heatCells(
    s.sites.flatMap((x) =>
      x.spots.map((p) => ({ u: p.u, v: p.v, count: p.planted.count, place: x.site })),
    ),
  )
  return (
    <div className="mt-4 grid items-start gap-(--g) @3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <HeatMap map={map} cells={cells} unit="plants" active={hover} onHover={setHover} />
      <div className="grid min-w-0 gap-6">
        <PlaceList
          unit="plants"
          active={hover}
          onHover={setHover}
          rows={s.sites.map((x) => ({
            id: x.site,
            name: x.site,
            icon: (
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-foreground text-lg font-bold text-background">
                {letter(x.site)}
              </span>
            ),
            side: s.side,
            share: x.planted,
            league: x.league,
            what: `${wonText(s)}: ${shareText(x.won, 'rounds')}`,
          }))}
        />
        <BarList
          items={[
            { key: 'planted', label: 'Rounds with a plant', share: s.planted, ref: s.league },
            { key: 'won', label: wonText(s), share: s.won, ref: s.league_won },
          ]}
        />
        <div>
          <SubHead>When it goes down</SubHead>
          <BarList
            refName="none"
            unit="plants"
            items={s.times.map((t) => ({
              key: String(t.from_s),
              label: t.to_s ? `${t.from_s} to ${t.to_s} s` : `${t.from_s} s and later`,
              share: t.planted,
            }))}
          />
        </div>
        {s.planters.length > 0 && (
          <div>
            <SubHead>Who plants</SubHead>
            <IconShares
              label="Who plants"
              items={s.planters.map((p) => ({
                key: p.player,
                name: p.player,
                icon: <AgentIcon name={capitalise(p.agent)} size={40} />,
                share: { count: p.count, total: s.planted.count },
                tip: shareTip(
                  `${p.player} plants on ${capitalise(p.agent)}`,
                  { count: p.count, total: s.planted.count },
                  undefined,
                  'plants',
                ),
              }))}
            />
          </div>
        )}
      </div>
    </div>
  )
}

const siteParts = (s: SpikeSide) =>
  [...s.sites]
    .sort((a, b) => a.site.localeCompare(b.site))
    .map((x) => ({
      key: x.site,
      count: x.planted.count,
      fill: SITE_FILL[letter(x.site)],
      short: letter(x.site),
      text: isSmall(x.planted)
        ? `${x.planted.count}/${x.planted.total}`
        : `${percentOf(x.planted)}%`,
      bright: live(x.won) ? percentOf(x.won) : undefined,
      tip: tip(
        x.site,
        gamesLine(x.planted, 'plants'),
        againstLine(x.planted, x.league, undefined, 'plants'),
        `${wonText(s)}: ${gamesLine(x.won, 'rounds')}`,
      ),
    }))

const plantsOf = (s: SpikeSide) => s.sites.reduce((sum, x) => sum + x.planted.count, 0)

const isFew = (s: SpikeSide) => plantsOf(s) < GREY_UNDER

function AllMaps({ maps, side }: { maps: SpikeMap[]; side: Side }) {
  const pickMap = usePickMap()
  const planted = (m: SpikeMap) => m.sides.find((s) => s.side === Side.attacker)?.planted.count ?? 0
  const rows = maps
    .toSorted((a, b) => planted(b) - planted(a))
    .flatMap((m) => m.sides.filter((s) => s.side === side).map((s) => ({ map: m.map, s })))
    .filter((r) => live(r.s.planted))
  const sites = [...new Set(rows.flatMap((r) => r.s.sites.map((x) => letter(x.site))))].sort()
  const won = side === Side.attacker ? 'Won after planting' : 'Took the site back'
  return (
    <>
      <Legend
        items={sites.map((site) => ({ name: `${site} site`, look: SITE_MARK[site] }))}
        few={rows.some((r) => isFew(r.s)) && 'plants'}
      />
      <Table label="Plants by map and site" className="max-md:[&_td]:px-2 max-md:[&_th]:px-2">
        <caption className="sr-only">Plants by map and site</caption>
        <thead>
          <tr>
            <th scope="col" className="w-20 md:w-44">
              Map
            </th>
            <th scope="col" className="text-left">
              Plants by site, bright part: {won.toLowerCase()}
            </th>
            <th scope="col" className="w-52 @max-xl:hidden">
              Rounds with a plant
            </th>
            <th scope="col" className="w-22 max-md:whitespace-normal md:w-48">
              {won}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ map, s }) => (
            <tr
              key={map}
              data-tip={tip(
                mapTitle(map),
                `Plants: ${gamesLine(s.planted, 'rounds')}`,
                againstLine(s.planted, s.league, undefined, 'rounds'),
                `${wonText(s)}: ${gamesLine(s.won, 'rounds')}`,
                againstLine(s.won, s.league_won, undefined, 'rounds'),
              )}
              className="row-live"
            >
              <th scope="row" className="font-medium">
                <button
                  type="button"
                  className="flex items-center gap-2 max-md:flex-col max-md:items-start max-md:gap-1 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  onClick={() => pickMap(map)}
                >
                  <MapImage map={map} width={64} height={28} />
                  {mapTitle(map)}
                </button>
              </th>
              <td>
                <Stack parts={siteParts(s)} total={plantsOf(s)} few={isFew(s)} />
              </td>
              <td className="@max-xl:hidden">
                <Share share={s.planted} unit="rounds" percent compact />
              </td>
              <td className="max-md:[&_.xn]:block">
                <Share share={s.won} unit="rounds" percent />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  )
}
