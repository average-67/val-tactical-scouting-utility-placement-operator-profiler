import type { ComponentProps } from 'react'
import { Shield, Sword } from 'lucide-react'
import { type MapFights, Side, type SideFights } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Tip } from '@/components/shared/hint'
import { MapImage } from '@/components/shared/map-image'
import { PhotoTile } from '@/components/shared/photo-tile'
import { Share } from '@/components/shared/share'
import { useLinks } from '@/hooks/use-links'
import { still } from '@/lib/game/head-art'
import { countText, isSmall, xOfN } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { shareCard } from '@/lib/stats/tip-cards'
import { capitalise, mapTitle, SIDE_LABEL, sideWord } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { bestWorst, kdText, perMap, strongSide } from './fights-data'
import type { Fought } from './fights-data'
import { siteOf } from './site-badge'

type PhotoTileProps = ComponentProps<typeof PhotoTile>

export const SideIcon = ({ side }: { side: Side }) =>
  side === Side.attacker ? (
    <Sword aria-hidden className="size-4 shrink-0 text-side-1" />
  ) : (
    <Shield aria-hidden className="size-4 shrink-0 text-side-2" />
  )

const SideKd = ({ s: { side, fights } }: { s: SideFights }) => (
  <Tip
    tip={{
      title: SIDE_LABEL[side],
      picture: <SideIcon side={side} />,
      count: unitCount(fights.rounds, 'rounds'),
      rows: [
        { name: 'Kills', value: countText(fights.kills) },
        { name: 'Deaths', value: countText(fights.deaths) },
      ],
    }}
  >
    <span tabIndex={0} className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <SideIcon side={side} />
      <span className="sr-only">{capitalise(sideWord(side))}</span>
      K/D {kdText(fights)}
    </span>
  </Tip>
)

type PlaceProps = Pick<PhotoTileProps, 'above' | 'value' | 'sample' | 'tip'> & { map: string }

/** A map of theirs, on its own picture. */
function Place({ map, ...tile }: PlaceProps) {
  const links = useLinks()
  return (
    <li>
      <PhotoTile
        {...tile}
        go={links.map(map)}
        name={mapTitle(map)}
        art={
          <img
            src={still(map)}
            alt=""
            loading="lazy"
            className="absolute inset-0 -z-10 size-full object-cover"
          />
        }
        className="min-h-36"
      />
    </li>
  )
}

const placeCard = (m: MapFights): TipCard => {
  const [kills, deaths] = perMap(m.fights, m.won.total)
  return {
    title: mapTitle(m.map),
    picture: <MapImage map={m.map} width={48} height={32} />,
    unit: 'maps',
    count: xOfN(m.won, 'maps won'),
    few: isSmall(m.won),
    rows: [
      ...(m.agent
        ? [
            {
              name: `Played ${capitalise(m.agent)}`,
              icon: <AgentIcon name={m.agent} size={20} />,
              value: `${m.agent_maps}/${unitCount(m.won.total, 'maps')}`,
            },
          ]
        : []),
      { name: 'Kills a map', value: kills },
      { name: 'Deaths a map', value: deaths },
    ],
  }
}

const mapPlace = (above: string, m: MapFights) => (
  <Place
    above={above}
    map={m.map}
    value={`K/D ${kdText(m.fights)}`}
    sample={
      <>
        won <Share share={m.won} unit="maps" percent compact />
      </>
    }
    tip={placeCard(m)}
  />
)

export function SidesLine({ p }: { p: Fought }) {
  const side = strongSide(p)
  if (!side) return null
  const sides = p.sides.toSorted((a, b) => Number(b.side === side) - Number(a.side === side))
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 tabular-nums">
      <Tip tip="Their stronger side comes first">
        <span tabIndex={0} className="text-muted-foreground">
          Side
        </span>
      </Tip>
      {sides.map((s) => (
        <span key={s.side} className={s.side === side ? 'font-medium' : 'text-muted-foreground'}>
          <SideKd s={s} />
        </span>
      ))}
    </div>
  )
}

type PlacesProps = { p: Fought; oneMap: boolean }

export function Places({ p, oneMap }: PlacesProps) {
  const { best, worst } = bestWorst(p.maps)
  const lurks = p.lurks && p.lurks.rounds.count > 0 ? p.lurks : undefined
  const site = siteOf(lurks?.callout)
  if (!best && !lurks?.map) return null
  return (
    <ul className="grid grow auto-cols-fr gap-3 @md:grid-flow-col">
      {best && worst && mapPlace('Best map', best)}
      {best && worst && mapPlace('Hardest map', worst)}
      {lurks?.map && (
        <Place
          above="Plays alone"
          tip={shareCard('Plays alone', lurks.rounds, {
            unit: 'attack rounds',
            sub: oneMap ? mapTitle(lurks.map) : 'All maps',
            rows: lurks.callout ? [{ name: 'Most at', value: lurks.callout }] : [],
            hint: 'Attack rounds they stood 30 m or more from the other attackers 20, 40 or 60 s in',
          })}
          map={lurks.map}
          value={site ? `Site ${site}` : lurks.callout}
          sample={<Share share={lurks.rounds} unit="attack rounds" percent compact />}
        />
      )}
    </ul>
  )
}
