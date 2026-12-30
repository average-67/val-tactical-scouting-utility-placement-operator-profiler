import { useState } from 'react'
import { Side, useSpike } from '@/api/generated'
import type { SpikeMap, SpikeSide } from '@/api/generated'
import { HeatMap } from '@/components/map/heat-map'
import { SiteBadge } from '@/components/players/site-badge'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { IconShares } from '@/components/shared/icon-shares'
import { Block, Note, Seg, SubHead } from '@/components/shared/layout'
import { MapThumb } from '@/components/shared/map-image'
import { PlaceList } from '@/components/shared/place-list'
import { heatCells } from '@/lib/map/heat'
import { Plot } from '@/components/shared/plots'
import { WonRate } from '@/components/shared/won-rate'
import { useLinks } from '@/hooks/use-links'
import { useLineup } from '@/hooks/use-lineup'
import { useChoice } from '@/hooks/use-pick'
import { ok } from '@/lib/query/api'
import { isSmall, leagueOf, live, percentText, wholePercent, xOfN } from '@/lib/stats/shapes'
import { shareRow } from '@/lib/stats/share-row'
import { ChartKind, gamesLine, type TipCard } from '@/lib/stats/tip'
import { partsCard, shareCard } from '@/lib/stats/tip-cards'
import { capitalise, mapTitle } from '@/lib/text/format'

const SIDES = [
  [Side.attacker, 'They plant'],
  [Side.defender, 'Planted on them'],
] as const

const letter = (site: string) => site[0]

const SITE_MARK: Record<string, string> = {
  A: 'bg-chart-1',
  B: 'bg-chart-2',
  C: 'bg-(--kind-flash)',
}

const THIRD_SITE = 'C'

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
      lead={
        map
          ? 'Which site, when, and who wins after it.'
          : 'Height: rounds with a plant. Colours: the site. Bright part: rounds this team won after it, dark part: lost. Under each map: how often they win after it, beside the league. Maps with fewer than 8 rounds are left out.'
      }
      few="plants"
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
  const { player } = useLineup()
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
            icon: <SiteBadge site={letter(x.site)} />,
            side: s.side,
            share: x.planted,
            league: x.league,
            what: `${wonText(s)}: ${gamesLine(x.won, 'rounds')}`,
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
              label: t.to_s ? `${t.from_s} → ${t.to_s} s` : `${t.from_s} s+`,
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
                tip: shareCard(
                  p.player,
                  { count: p.count, total: s.planted.count },
                  {
                    unit: 'plants',
                    sub: `Plants on ${capitalise(p.agent)}`,
                  },
                ),
                link: player(p.player, map),
              }))}
            />
          </div>
        )}
      </div>
    </div>
  )
}

function mapCard(map: string, s: SpikeSide): TipCard {
  const sites = s.sites.toSorted((a, b) => a.site.localeCompare(b.site))
  const parts = sites.map((x) => ({
    name: x.site,
    look: SITE_MARK[letter(x.site)],
    size: x.planted.count,
    value: percentText(x.planted),
    note: `won ${percentText(x.won)}, ${xOfN(x.won, 'plants')}`,
    few: isSmall(x.won),
  }))
  const card = partsCard(mapTitle(map), parts, {
    total: s.planted.count,
    sub: 'Rounds with a plant',
    value: percentText(s.planted),
    count: xOfN(s.planted, 'rounds'),
    league: s.league,
    unit: 'rounds',
  })
  const won = shareRow(wonText(s), s.won, 'rounds')
  const beside = leagueOf(s.league_won)
  return {
    ...card,
    unit: 'plants',
    chart: { kind: ChartKind.stack, parts, total: s.planted.count },
    rows: [
      beside === undefined ? won : { ...won, note: `${won.note}, league ${wholePercent(beside)}` },
    ],
  }
}

function barsOf(s: SpikeSide, sites: string[]) {
  const bars = sites.flatMap((site) => {
    const at = s.sites.find((x) => letter(x.site) === site)
    if (!at) return site === THIRD_SITE ? [] : [{ value: 0, lost: 0 }]
    const value = (100 * at.planted.count) / s.planted.total
    const lost = at.won.total > 0 ? value * (1 - at.won.count / at.won.total) : 0
    return [{ value, lost }]
  })
  return { values: bars.map((b) => b.value), onTop: bars.map((b) => b.lost) }
}

type AllMapsProps = { maps: SpikeMap[]; side: Side }

function AllMaps({ maps, side }: AllMapsProps) {
  const rows = maps
    .flatMap((m) => m.sides.filter((s) => s.side === side).map((s) => ({ map: m.map, s })))
    .filter((r) => live(r.s.planted) && !isSmall(r.s.planted))
    .toSorted((a, b) => b.s.planted.total - a.s.planted.total)
  const sites = [...new Set(rows.flatMap((r) => r.s.sites.map((x) => letter(x.site))))].sort()
  const links = useLinks()
  if (rows.length === 0) return <Note>No map with 8 rounds or more in this window.</Note>
  return (
    <Plot
      label="Rounds with a plant, by map and site"
      bars={sites.map((site) => ({ name: `${site} site`, look: SITE_MARK[site] }))}
      note="Percent of rounds, dark: lost"
      items={rows.map(({ map, s }) => ({
        key: map,
        ...barsOf(s, sites),
        go: links.map(map),
        picture: <MapThumb map={map} />,
        name: mapTitle(map),
        note: <WonRate won={s.won} league={s.league_won} />,
        tip: mapCard(map, s),
      }))}
    />
  )
}
