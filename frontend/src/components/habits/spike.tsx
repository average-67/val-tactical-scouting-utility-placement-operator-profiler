import { useState } from 'react'
import { Side, useSpike } from '@/api/generated'
import type { SpikeMap, SpikeSide } from '@/api/generated'
import { HeatMap } from '@/components/map/heat-map'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { Tip } from '@/components/shared/hint'
import { Block, Note, Seg } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { PlaceList } from '@/components/shared/place-list'
import { Share } from '@/components/shared/share'
import { heatCells } from '@/lib/map/heat'
import { usePickMap } from '@/hooks/use-pick'
import { ok } from '@/lib/query/api'
import { live, percentOf } from '@/lib/stats/shapes'
import { againstLine, gamesLine, shareTip, tip } from '@/lib/stats/tip'
import { capitalise, mapTitle } from '@/lib/text/format'

const SIDES = [
  [Side.attacker, 'They plant'],
  [Side.defender, 'Planted on them'],
] as const

const letter = (site: string) => site[0]

type SpikeBlockProps = { team: string; window?: string; map?: string }

export function SpikeBlock({ team, window, map }: SpikeBlockProps) {
  const [side, setSide] = useState<Side>(Side.attacker)
  const s = ok(useSpike(team, { window }).data)
  if (!s) return null
  const rows = s.maps.filter((m) => !map || m.map === map)
  const one = map ? rows[0]?.sides.find((x) => x.side === side) : undefined
  return (
    <Block
      mark="spike"
      title={map ? `Where does the spike go on ${mapTitle(map)}?` : 'Where does the spike go?'}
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
    <div className="mt-4 grid items-start gap-(--g) lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <HeatMap map={map} cells={cells} unit="plants" active={hover} onHover={setHover} />
      <div className="grid min-w-0 gap-6">
        <PlaceList
          unit="plants"
          percent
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
            what: `${wonText(s)}: ${x.won.count} of ${x.won.total}`,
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
                  <span className="text-caption text-muted-foreground">
                    {p.count} of {s.planted.count}
                  </span>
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
  const rows = maps
    .flatMap((m) => m.sides.filter((s) => s.side === side).map((s) => ({ map: m.map, s })))
    .filter((r) => live(r.s.planted))
    .sort((a, b) => b.s.planted.count - a.s.planted.count)
  return (
    <table className="mt-4 w-full border-separate border-spacing-y-1.5">
      <caption className="sr-only">Plants by map and site</caption>
      <thead className="text-label text-muted-foreground">
        <tr>
          <th scope="col" className="w-44 text-left font-normal">
            Map
          </th>
          <th scope="col" className="text-left font-normal">
            Plants by site
          </th>
          <th scope="col" className="w-52 text-right font-normal max-md:hidden">
            Rounds with a plant
          </th>
          <th scope="col" className="w-48 text-right font-normal">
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
            <th scope="row" className="pr-4 text-left font-medium">
              <button
                type="button"
                className="flex items-center gap-2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                onClick={() => pickMap(map)}
              >
                <MapImage map={map} width={56} height={26} />
                {mapTitle(map)}
              </button>
            </th>
            <td>
              <span className="flex h-7 gap-0.5">
                {[...s.sites]
                  .sort((a, b) => a.site.localeCompare(b.site))
                  .map((x) =>
                    x.planted.count ? (
                      <Tip
                        key={x.site}
                        tip={`${x.site}: ${x.planted.count} of ${x.planted.total} plants, league ${percentOf(x.league)}%. ${wonText(s)}: ${x.won.count} of ${x.won.total}`}
                      >
                        <span
                          className={`flex min-w-6 items-center justify-center overflow-hidden text-label font-medium whitespace-nowrap ${x === s.sites[0] ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}
                          style={{ flexGrow: x.planted.count, flexBasis: 0 }}
                        >
                          {letter(x.site)}
                          <span className="ml-1.5 max-sm:hidden">
                            {x.planted.count} of {x.planted.total}
                          </span>
                        </span>
                      </Tip>
                    ) : null,
                  )}
              </span>
            </td>
            <td className="text-right max-md:hidden">
              <Share share={s.planted} unit="rounds" percent />
            </td>
            <td className="text-right">
              <Share share={s.won} unit="rounds" percent />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
