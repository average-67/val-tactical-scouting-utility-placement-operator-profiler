import { useState } from 'react'
import { Side, useSpike } from '@/api/generated'
import type { SpikeMap, SpikeSide } from '@/api/generated'
import { HeatMap } from '@/components/map/heat-map'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { Block, Note, Seg } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { Table } from '@/components/ui/table'
import { PlaceList } from '@/components/shared/place-list'
import { Share, ShareStack } from '@/components/shared/share'
import { heatCells } from '@/lib/map/heat'
import { useChoice, usePickMap } from '@/hooks/use-pick'
import { ok } from '@/lib/query/api'
import { isSmall, live, percentOf, shareText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, shareTip, tip } from '@/lib/stats/tip'
import { capitalise, mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const SIDES = [
  [Side.attacker, 'They plant'],
  [Side.defender, 'Planted on them'],
] as const

const letter = (site: string) => site[0]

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
    >
      <Seg label="Spike" value={side} options={SIDES} onChange={setSide} />
      {map ? (
        one && one.planted.count > 0 ? (
          <OneMap key={side} map={map} s={one} />
        ) : (
          <div className="mt-4">
            <Note>No plant with a place recorded on {mapTitle(map)} in this window.</Note>
          </div>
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
          <h3 className="mb-2 text-label text-muted-foreground">When it goes down</h3>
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
            <h3 className="mb-2 text-label text-muted-foreground">Who plants</h3>
            <ul className="flex flex-wrap gap-5">
              {s.planters.map((p) => (
                <li
                  key={p.player}
                  data-tip={shareTip(
                    `${p.player} plants on ${capitalise(p.agent)}`,
                    { count: p.count, total: s.planted.count },
                    undefined,
                    'plants',
                  )}
                  className="row-live -m-1 flex flex-col items-center gap-1 rounded-sm p-1 text-label"
                >
                  <AgentIcon name={capitalise(p.agent)} size={40} />
                  {p.player}
                  <ShareStack share={{ count: p.count, total: s.planted.count }} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}

function AllMaps({ maps, side }: { maps: SpikeMap[]; side: Side }) {
  const pickMap = usePickMap()
  const planted = (m: SpikeMap) => m.sides.find((s) => s.side === Side.attacker)?.planted.count ?? 0
  const rows = maps
    .toSorted((a, b) => planted(b) - planted(a))
    .flatMap((m) => m.sides.filter((s) => s.side === side).map((s) => ({ map: m.map, s })))
    .filter((r) => live(r.s.planted))
  return (
    <div className="mt-4">
      <Table label="Plants by map and site">
        <caption className="sr-only">Plants by map and site</caption>
        <thead>
          <tr>
            <th scope="col" className="w-44">
              Map
            </th>
            <th scope="col" className="text-left">
              Plants by site, bright: won
            </th>
            <th scope="col" className="w-52 @max-xl:hidden">
              Rounds with a plant
            </th>
            <th scope="col" className="@xl:w-48">
              {side === Side.attacker ? 'Won after planting' : 'Took it back'}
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
                  className="flex items-center gap-2 underline-offset-4 pointer-coarse:min-h-10 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  onClick={() => pickMap(map)}
                >
                  <MapImage map={map} width={56} height={26} />
                  {mapTitle(map)}
                </button>
              </th>
              <td>
                <span className="group/bar flex h-7 gap-0.5">
                  {[...s.sites]
                    .sort((a, b) => a.site.localeCompare(b.site))
                    .map((x) =>
                      x.planted.count ? (
                        <span
                          key={x.site}
                          tabIndex={0}
                          data-tip={`${x.site}: ${shareText(x.planted, 'plants')}, league ${percentOf(x.league)}%\n${wonText(s)}: ${shareText(x.won, 'rounds')}`}
                          className={cn(
                            'relative isolate flex min-w-6 items-center justify-center overflow-hidden text-label font-medium whitespace-nowrap transition-[opacity,margin] duration-(--dur) ease-(--ease) group-has-[span:hover]/bar:not-[:hover]:opacity-40 hover:-my-[3px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                            x === s.sites[0]
                              ? 'bg-primary text-primary-foreground [--lost:36%]'
                              : 'bg-secondary [--lost:40%] in-data-[theme=light]:[--lost:12%]',
                          )}
                          style={{ flexGrow: x.planted.count, flexBasis: 0 }}
                        >
                          {live(x.won) && (
                            <span
                              aria-hidden
                              className="absolute inset-y-0 right-0 -z-1 bg-black opacity-(--lost)"
                              style={{ width: `${100 - percentOf(x.won)}%` }}
                            />
                          )}
                          {letter(x.site)}
                          <span
                            className={cn(
                              'ml-1.5 @max-md:hidden',
                              percentOf(x.planted) < 30 && '@max-3xl:hidden',
                            )}
                          >
                            {isSmall(x.planted)
                              ? `${x.planted.count}/${x.planted.total}`
                              : `${percentOf(x.planted)}%`}
                          </span>
                        </span>
                      ) : null,
                    )}
                </span>
              </td>
              <td className="@max-xl:hidden">
                <Share share={s.planted} unit="rounds" percent compact />
              </td>
              <td>
                <Share share={s.won} unit="rounds" percent compact />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  )
}
