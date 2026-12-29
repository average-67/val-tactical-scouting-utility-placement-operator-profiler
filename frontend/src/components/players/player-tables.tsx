import type { ComponentProps } from 'react'
import { Shield, Sword } from 'lucide-react'
import { type MapFights, Side, type SideFights } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { PhotoTile } from '@/components/shared/photo-tile'
import { Share } from '@/components/shared/share'
import { useLinks } from '@/hooks/use-links'
import { still } from '@/lib/game/head-art'
import { countText } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import { bestWorst, kdText, strongSide } from './fights-data'
import type { Fought } from './fights-data'
import { siteOf } from './site-badge'

type PhotoTileProps = ComponentProps<typeof PhotoTile>

const SideIcon = ({ side }: { side: Side }) =>
  side === Side.attacker ? (
    <Sword aria-hidden className="size-4 shrink-0 text-side-1" />
  ) : (
    <Shield aria-hidden className="size-4 shrink-0 text-side-2" />
  )

const SideKd = ({ s: { side, fights } }: { s: SideFights }) => (
  <Tip
    tip={tip(
      `On ${sideWord(side)}`,
      `Kills: ${countText(fights.kills)}`,
      `Deaths: ${countText(fights.deaths)}`,
      `Rounds: ${countText(fights.rounds)}`,
    )}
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
    tip={tip(mapTitle(m.map), `K/D: ${kdText(m.fights)}`, `Maps won: ${gamesLine(m.won, 'maps')}`)}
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
          tip={tip(
            mapTitle(lurks.map),
            `Attack rounds they stood 30 m or more from the other attackers 20, 40 or 60 s in${oneMap ? '' : ', on all maps'}`,
            lurks.callout && `Most at: ${lurks.callout}`,
            `Attack rounds: ${gamesLine(lurks.rounds, 'attack rounds')}`,
          )}
          map={lurks.map}
          value={site ? `Site ${site}` : lurks.callout}
          sample={<Share share={lurks.rounds} unit="attack rounds" percent compact />}
        />
      )}
    </ul>
  )
}
