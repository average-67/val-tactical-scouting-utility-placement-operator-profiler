import { Shield, Sword } from 'lucide-react'
import type { ReactNode } from 'react'
import { type MapFights, type Share, Side, type SideFights } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { MapName } from '@/components/shared/names'
import { Share as ShareText } from '@/components/shared/share'
import { still } from '@/lib/game/head-art'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { bestWorst, kdText, strongSide } from './fights-data'
import type { Fought } from './fights-data'
import { siteOf } from './site-badge'

type RoundsProps = { share: Share; unit: string }

export const Rounds = ({ share, unit }: RoundsProps) => (
  <Tip tip={gamesLine(share, unit)}>
    <span>
      <ShareText share={share} unit={unit} percent compact />
    </span>
  </Tip>
)

const SideIcon = ({ side }: { side: Side }) =>
  side === Side.attacker ? (
    <Sword aria-hidden className="size-4 shrink-0 text-side-1" />
  ) : (
    <Shield aria-hidden className="size-4 shrink-0 text-side-2" />
  )

const SideKd = ({ s: { side, fights } }: { s: SideFights }) => (
  <Tip
    tip={`On ${sideWord(side)}: ${unitCount(fights.kills, 'kills')}, ${unitCount(fights.deaths, 'deaths')}, ${unitCount(fights.rounds, 'rounds')}`}
  >
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <SideIcon side={side} />
      <span className="sr-only">{capitalise(sideWord(side))}</span>
      K/D {kdText(fights)}
    </span>
  </Tip>
)

type PlaceProps = { label: string; tip?: string; map: string; figure: ReactNode; rest: ReactNode }

/** A map of theirs, on its own picture. */
const Place = ({ label, tip, map, figure, rest }: PlaceProps) => (
  <li
    data-tip={tip}
    className="relative isolate flex min-h-36 flex-col overflow-hidden rounded-md p-3 text-white [--accent-text:#fff]"
  >
    <img
      src={still(map)}
      alt=""
      loading="lazy"
      className="absolute inset-0 -z-10 size-full object-cover"
    />
    <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/85 to-black/15" />
    <span className="w-fit rounded-sm bg-black/60 px-2 py-0.5 text-label">{label}</span>
    <span className="mt-auto font-heading text-lg leading-6 font-bold">
      <MapName map={map} />
    </span>
    <span className="flex flex-wrap items-baseline gap-x-2">
      {figure}
      <span className="text-caption text-white/80 [&_*]:text-inherit">{rest}</span>
    </span>
  </li>
)

const mapPlace = (label: string, m: MapFights) => (
  <Place
    label={label}
    map={m.map}
    figure={<b className="font-label">K/D {kdText(m.fights)}</b>}
    rest={
      <>
        won <ShareText share={m.won} unit="maps" percent compact />
      </>
    }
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
          label="Plays alone"
          tip={tip(
            `Attack rounds they stood 30 m or more from the other attackers 20, 40 or 60 s in${oneMap ? '' : ', on all maps'}`,
            lurks.callout && `Most at ${lurks.callout} on ${mapTitle(lurks.map)}`,
          )}
          map={lurks.map}
          figure={<b className="font-label">{site ? `Site ${site}` : lurks.callout}</b>}
          rest={<Rounds share={lurks.rounds} unit="attack rounds" />}
        />
      )}
    </ul>
  )
}
