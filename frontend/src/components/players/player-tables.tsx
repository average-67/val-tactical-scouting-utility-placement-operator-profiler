import { Shield, Sword } from 'lucide-react'
import type { ReactNode } from 'react'
import { type Lurk, type MapFights, type Share, Side, type SideFights } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Tip } from '@/components/shared/hint'
import { MapImage } from '@/components/shared/map-image'
import { AgentName, MapName } from '@/components/shared/names'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Share as ShareText } from '@/components/shared/share'
import { gamesLine } from '@/lib/stats/tip'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { bestWorst, kdText, strongSide } from './fights-data'
import type { Fought } from './fights-data'
import { SiteBadge, siteOf } from './site-badge'

const num = 'tabular-nums'

type RoundsProps = { share: Share; unit: string }

export const Rounds = ({ share, unit }: RoundsProps) => (
  <Tip tip={gamesLine(share, unit)}>
    <span>
      <ShareText share={share} unit={unit} percent compact />
    </span>
  </Tip>
)

const MapShare = ({ share }: { share: Share }) => (
  <ShareText share={share} unit="maps" percent compact className="max-sm:whitespace-normal" />
)

type AgentsTableProps = Pick<Fought, 'agents'> & { map?: string }

export const AgentsTable = ({ agents, map }: AgentsTableProps) => (
  <Table className="max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5">
    <TableHeader>
      <TableRow>
        <TableHead>Agent</TableHead>
        <TableHead className={num}>Maps</TableHead>
        <TableHead className={num}>Won</TableHead>
        <TableHead className={num}>K/D</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {agents.slice(0, 3).map((a) => (
        <TableRow key={a.agent}>
          <TableCell>
            <span className="flex items-center gap-2.5 font-medium">
              <AgentIcon name={a.agent} size={26} />
              <AgentName name={a.agent} map={map} />
            </span>
          </TableCell>
          <TableCell className={num}>
            <MapShare share={a.games} />
          </TableCell>
          <TableCell className={num}>{a.won ? <MapShare share={a.won} /> : '—'}</TableCell>
          <TableCell className={num}>{a.fights ? kdText(a.fights) : '—'}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
)

type LineProps = {
  label: string
  tip?: string
  what: ReactNode
  figure: ReactNode
  rest?: ReactNode
}

const Line = ({ label, tip, what, figure, rest }: LineProps) => (
  <TableRow>
    <TableHead
      scope="row"
      className="px-2 font-normal text-muted-foreground max-sm:px-1 max-sm:whitespace-normal"
    >
      {tip ? (
        <Tip tip={tip}>
          <span tabIndex={0}>{label}</span>
        </Tip>
      ) : (
        label
      )}
    </TableHead>
    <TableCell className="px-2 text-left font-medium max-sm:px-1">{what}</TableCell>
    <TableCell className="px-2 tabular-nums max-sm:px-1">{figure}</TableCell>
    <TableCell className="px-2 text-muted-foreground tabular-nums max-sm:px-1">{rest}</TableCell>
  </TableRow>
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

const PlacedMap = ({ map }: { map: string }) => (
  <span className="flex items-center gap-2">
    <MapImage map={map} width={40} height={18} className="max-sm:hidden" />
    <MapName map={map} />
  </span>
)

const mapLine = (label: string, m: MapFights) => (
  <Line
    label={label}
    what={<PlacedMap map={m.map} />}
    figure={
      <span className="whitespace-nowrap">
        K/D {kdText(m.fights)}
        <span className="block text-muted-foreground">
          won <ShareText share={m.won} unit="maps" percent compact />
        </span>
      </span>
    }
  />
)

const Spot = ({ map, callout }: Pick<Lurk, 'map' | 'callout'>) => {
  const site = siteOf(callout)
  if (!map || !callout) return null
  return (
    <Tip tip={`Most at ${callout} on ${mapTitle(map)}`}>
      <span className="inline-block align-middle">
        {site ? <SiteBadge site={site} said="most near" /> : callout}
      </span>
    </Tip>
  )
}

export function SidesLine({ p }: { p: Fought }) {
  const side = strongSide(p)
  if (!side) return null
  const sides = p.sides.toSorted((a, b) => Number(b.side === side) - Number(a.side === side))
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 tabular-nums">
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

type HabitsTableProps = { p: Fought; oneMap: boolean }

export function HabitsTable({ p, oneMap }: HabitsTableProps) {
  const { best, worst } = bestWorst(p.maps)
  const lurks = p.lurks && p.lurks.rounds.count > 0 ? p.lurks : undefined
  return (
    <Table>
      <TableBody>
        {best && worst && mapLine('Best map', best)}
        {best && worst && mapLine('Hardest map', worst)}
        {lurks && (
          <Line
            label="Plays alone"
            tip="Attack rounds they stood 30 m or more from the other attackers 20, 40 or 60 s in"
            what={lurks.map && <PlacedMap map={lurks.map} />}
            figure={
              <Rounds
                share={lurks.rounds}
                unit={oneMap ? 'attack rounds' : 'attack rounds on all maps'}
              />
            }
            rest={<Spot map={lurks.map} callout={lurks.callout} />}
          />
        )}
      </TableBody>
    </Table>
  )
}
