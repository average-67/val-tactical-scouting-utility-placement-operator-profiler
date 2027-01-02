import { Ban, Check } from 'lucide-react'
import { Fragment, type ReactNode, useContext, useMemo } from 'react'
import type { SheetMap } from '@/api/generated'
import { useMapsOperator, Weapon } from '@/api/generated'
import { HeatLayer } from '@/components/map/heat/heat-layer'
import { MapFloor, MapNames } from '@/components/map/map-floor'
import { spread } from '@/components/map/mark-logic'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { GoPicture } from '@/components/shared/layout/go'
import { CastIcon, SideDot } from '@/components/shared/pictures/icons'
import { Share } from '@/components/shared/charts/share'
import { portrait, weaponImage } from '@/lib/game/val-assets'
import { useLineup } from '@/hooks/data/use-lineup'
import { useLinks } from '@/hooks/address/use-links'
import type { Go } from '@/lib/nav/go'
import { abilityTitle, cells, cellToUv } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'
import { SlotKind } from '@/lib/report/report-store'
import { operatorSpot } from '@/lib/report/sheet-picks'
import {
  type MeterRow,
  metersOf,
  type OrderStep,
  poolOf,
  setupKey,
  type Wish,
  wishesOf,
} from '@/lib/report/sheet-rows'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import { Rate, Strip, Tile, Tiles } from './sheet-tiles'
import { EditorCtx } from '@/components/report/editor/dnd'
import { DragChip, Ed, KeptTile, SheetTitle, TileList } from '@/components/report/editor/kept'
import { MapArt } from './sheet-model'

type LineupSectionProps = { title: string; holder?: string | null }

export function LineupSection({ title, holder }: LineupSectionProps) {
  const { lineup, player } = useLineup()
  return (
    <div className="rp-block rp-tall">
      <SheetTitle text={title} />
      <Tiles>
        {lineup.map((p) => {
          const [main, ...others] = poolOf(p)
          return (
            <Tile
              key={p.name}
              k={`player:${p.name}`}
              art={main && <img src={portrait(main.agent)} alt="" />}
              icon={
                p.name === holder && (
                  <img src={weaponImage(Weapon.operator)} alt="Operator" className="h-3 w-auto" />
                )
              }
              label={main && capitalise(main.agent)}
              name={p.name}
              rate={main?.games}
              unit="maps"
              link={player(p.name)}
            >
              <Strip
                items={others.map((a) => ({
                  key: a.agent,
                  icon: <AgentIcon name={capitalise(a.agent)} size={32} />,
                  share: a.games,
                }))}
              />
            </Tile>
          )
        })}
      </Tiles>
    </div>
  )
}

type ScreenPictureProps = { go: Go; label: string; children: ReactNode }

function ScreenPicture({ go, label, children }: ScreenPictureProps) {
  const editing = useContext(EditorCtx)?.editing
  return (
    <GoPicture go={editing ? undefined : go} label={label}>
      {children}
    </GoPicture>
  )
}

type WishTileProps = { w: Wish }

function WishTile({ w }: WishTileProps) {
  const links = useLinks()
  const name = mapTitle(w.map)
  return (
    <Tile
      k={`veto:${w.map}`}
      art={<MapArt map={w.map} />}
      ban={w.ban}
      name={name}
      sub={w.won && 'Won'}
      drag={{ name, kind: SlotKind.map }}
      rate={w.won}
      unit="maps"
      link={links.map(w.map)}
    >
      <Strip
        items={[
          { key: 'picks', icon: <Check aria-label="Picked" className={ICON} />, share: w.picks },
          { key: 'bans', icon: <Ban aria-label="Banned" className={ICON} />, share: w.bans },
        ]}
      />
    </Tile>
  )
}

const ICON = 'size-4'

type VetoSectionProps = {
  title: string
  tag: string
  order: OrderStep[]
  wishes: ReturnType<typeof wishesOf>
}

export function VetoSection({ title, tag, order, wishes }: VetoSectionProps) {
  const links = useLinks()
  const lists = [
    { k: 'wants', text: `${tag} want`, maps: wishes.wants },
    { k: 'avoids', text: `${tag} avoid`, maps: wishes.avoids },
  ]
  return (
    <div className="rp-block rp-flow">
      <SheetTitle text={title} />
      {order.length > 0 && (
        <>
          <Ed k="order" text="Likely order" as="h3" className="mt-3 font-semibold" />
          <Tiles>
            {order.map((s) => (
              <Tile
                key={s.k}
                k={s.k}
                art={<MapArt map={s.map} />}
                ban={s.ban}
                label={s.label}
                name={mapTitle(s.map)}
                rate={s.share}
                unit="series"
                link={links.map(s.map)}
              />
            ))}
          </Tiles>
        </>
      )}
      {lists
        .filter((l) => l.maps.length > 0)
        .map((l) => (
          <Fragment key={l.k}>
            <Ed k={l.k} text={l.text} as="h3" className="mt-4 font-semibold" />
            <Tiles>
              {l.maps.map((w) => (
                <WishTile key={w.map} w={w} />
              ))}
            </Tiles>
          </Fragment>
        ))}
    </div>
  )
}

type MapSectionProps = { m: SheetMap; team: string; window?: string }

const PRINTED_FLOOR = 234
const MARK = { w: 24, h: 24 }
const OPERATOR_MARK = { w: 50, h: 20 }
const placed = ({ x, y }: { x: number; y: number }) => ({
  left: `${(100 * x) / PRINTED_FLOOR}%`,
  top: `${(100 * y) / PRINTED_FLOOR}%`,
})

export function MapSection({ m, team, window }: MapSectionProps) {
  const links = useLinks()
  const { player } = useLineup()
  const timing = useMapsOperator(
    team,
    { map: m.map, window },
    { query: { enabled: !!team && !!m.operator.hold?.count } },
  )
  const layer = ok(timing.data)?.layer
  const spot = operatorSpot(layer)
  const heat = useMemo(
    () => (layer ? cells(layer).map((c) => ({ u: c.u, v: c.v, w: c.count })) : []),
    [layer],
  )
  const places = spread(
    [
      ...m.defaults.map((d) => ({ ...cellToUv(d.cell), ...MARK })),
      ...(spot ? [{ ...spot, ...OPERATOR_MARK }] : []),
    ],
    PRINTED_FLOOR,
  )
  return (
    <div className="rp-block rp-card">
      <header className="rp-cardhead">
        <span className="rp-pic">
          <MapArt map={m.map} />
        </span>
        <Ed k="title" text={mapTitle(m.map)} as="h2" go={links.map(m.map)} className="rp-name" />
        <ul className="rp-agents">
          {(m.comp?.comp ?? []).map((a) => (
            <li key={a}>
              <DragChip name={capitalise(a)}>
                <ScreenPicture go={links.agent(a, m.map)} label={capitalise(a)}>
                  <AgentIcon name={capitalise(a)} size={32} />
                </ScreenPicture>
              </DragChip>
            </li>
          ))}
        </ul>
      </header>
      <div className="rp-mapbody">
        {(m.defaults.length > 0 || spot) && (
          <div className="rp-floor">
            <MapFloor map={m.map} />
            <HeatLayer points={heat} />
            {m.defaults.map((d, i) => (
              <span
                key={setupKey(d)}
                className="rp-mark"
                data-side={d.side}
                style={placed(places[i])}
              >
                <CastIcon agent={capitalise(d.agent)} ability={d.ability} size={20} />
              </span>
            ))}
            {spot && (
              <span className="rp-opmark" style={placed(places[m.defaults.length])}>
                <img src={weaponImage(Weapon.operator)} alt="Operator" />
              </span>
            )}
            <MapNames map={m.map} />
          </div>
        )}
        <ul className="rp-setups">
          <TileList>
            {m.defaults.map((d) => {
              const place = d.callout ?? 'Open ground'
              return (
                <KeptTile
                  key={setupKey(d)}
                  k={setupKey(d)}
                  label={`${abilityTitle(d.ability)} at ${place}, ${sideWord(d.side)}`}
                  rate={d.rounds}
                  className="rp-setup"
                >
                  <ScreenPicture
                    go={links.ability(d.ability, m.map)}
                    label={abilityTitle(d.ability)}
                  >
                    <CastIcon agent={capitalise(d.agent)} ability={d.ability} size={24} />
                  </ScreenPicture>
                  <span className="rp-setupname">
                    <SideDot side={d.side} />
                    <Ed k={`place:${setupKey(d)}`} text={place} />
                    <span className="rp-lab">
                      {abilityTitle(d.ability)}, {sideWord(d.side)}
                    </span>
                  </span>
                  <Share share={d.rounds} unit="rounds" compact percent />
                </KeptTile>
              )
            })}
          </TileList>
        </ul>
      </div>
      <ul className="rp-grid">
        <TileList>
          {metersOf(m).map((x) => (
            <Meter
              key={x.k}
              {...x}
              go={
                x.k === 'operator' && m.operator.main_holder
                  ? player(m.operator.main_holder, m.map)
                  : undefined
              }
            />
          ))}
        </TileList>
      </ul>
    </div>
  )
}

type MeterProps = MeterRow & { go?: Go }

function Meter({ k, label, share, go }: MeterProps) {
  return (
    <KeptTile k={k} label={label} rate={share} className="rp-tile">
      <Ed k={`label:${k}`} text={label} go={go} className="rp-note" />
      <Rate share={share} unit="rounds" />
    </KeptTile>
  )
}
