import { VetoAction, VetoWho } from '@/api/generated'
import type { VetoFollow, VetoMap, VetoPlanOut, VetoStep } from '@/api/generated'
import { Block, KpiStrip, Note, Verdict } from '@/components/shared/layout'
import type { Line } from '@/components/shared/layout'
import { Hint } from '@/components/shared/hint'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { HeatCell, HeatCellLegend, Kpi } from '@/components/shared/viz'
import { OpponentField } from '@/components/teams/team-picker'
import { useTeamList } from '@/hooks/use-teams'
import type { OffReason } from '@/hooks/page-scope'
import { useTop } from '@/hooks/use-top'
import { mapTitle } from '@/lib/text/format'
import { windowLabel } from '@/lib/nav/window'
import { solid } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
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
import { often } from './veto-top'

type VetoPicks = {
  ban?: VetoMap
  anyBan?: VetoMap
  pick?: VetoMap
  decider?: VetoMap
}

type VetoVerdictProps = Pick<VetoPicks, 'ban' | 'pick' | 'anyBan'> & { after: VetoFollow[] }

function verdictLines(ban: VetoMap | undefined, pick: VetoMap | undefined, after: VetoFollow[]) {
  const lines: Line[] = []
  if (ban)
    lines.push({
      lead: `${often(ban.first_bans)} bans ${mapTitle(ban.map)} first.`,
      rest: (
        <>
          First ban in <Share share={ban.first_bans} unit="series" percent />.
        </>
      ),
    })
  if (pick)
    lines.push({
      lead: `${often(pick.picks)} picks ${mapTitle(pick.map)}.`,
      rest: (
        <>
          Picked in <Share share={pick.picks} unit="series" percent />.
        </>
      ),
    })
  for (const a of after.filter((a) => solid(a.rate)).slice(0, 3 - lines.length))
    lines.push({
      lead: `With ${mapTitle(a.gone)} gone, picks ${mapTitle(a.then)}.`,
      rest: <Share share={a.rate} unit="series" percent />,
    })
  return lines
}

export function VetoVerdict({ ban, pick, anyBan, after }: VetoVerdictProps) {
  const focus = ban ?? pick ?? anyBan
  return (
    <Verdict
      lines={verdictLines(ban, pick, after)}
      empty="No first ban or pick repeated in two series or more."
      image={
        focus && (
          <MapImage
            map={focus.map}
            width={400}
            height={88}
            className="h-full w-full rounded-none bg-transparent"
          />
        )
      }
    />
  )
}

export function VetoKpis({ ban, anyBan, pick, decider }: VetoPicks) {
  return (
    <KpiStrip>
      {ban && (
        <Kpi label={`First ban: ${mapTitle(ban.map)}`} share={ban.first_bans} unit="series" />
      )}
      {anyBan && (
        <Kpi label={`Banned at all: ${mapTitle(anyBan.map)}`} share={anyBan.bans} unit="series" />
      )}
      {pick && <Kpi label={`Picked: ${mapTitle(pick.map)}`} share={pick.picks} unit="series" />}
      {decider && (
        <Kpi label={`Decider: ${mapTitle(decider.map)}`} share={decider.decider} unit="series" />
      )}
    </KpiStrip>
  )
}

type MapsBlockProps = { maps: VetoMap[] }

export function MapsBlock({ maps }: MapsBlockProps) {
  return (
    <Block
      title="Which maps do they ban and pick?"
      sub="Share of the series where the map was in the veto. A dash means none in this window"
    >
      <div className="overflow-x-auto">
        <Table className="min-w-[420px] border-separate border-spacing-0">
          <TableHeader>
            <TableRow className="border-0">
              <TableHead>Map</TableHead>
              {['Banned', 'First ban', 'Picked', 'Decider'].map((h) => (
                <TableHead key={h} className="text-center">
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {maps.map((m) => (
              <TableRow key={m.map} className="border-0">
                <TableCell className="pr-2">
                  <span className="flex items-center gap-2">
                    <MapImage map={m.map} width={44} height={20} />
                    {mapTitle(m.map)}
                  </span>
                </TableCell>
                {[m.bans, m.first_bans, m.picks, m.decider].map((r, i) => (
                  <HeatCell key={i} share={r} />
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <HeatCellLegend />
    </Block>
  )
}

type OrderBlockProps = {
  p?: VetoPlanOut
  planPending: boolean
  planFailed: boolean
  opponent?: string
  team: string
  off?: OffReason
}

export function OrderBlock({ p, planPending, planFailed, opponent, team, off }: OrderBlockProps) {
  return (
    <Block
      title="What order does the veto take?"
      sub={
        opponent ? (
          <>
            Best of three, the scouted team bans first. Built from what each team did before.
            {p && <Windows p={p} team={team} opponent={opponent} />}
          </>
        ) : (
          'Best of three, the scouted team bans first. Pick your team to build the order.'
        )
      }
    >
      {!opponent && <OpponentField off={off} />}
      {planPending && <Skeleton role="status" className="h-24" aria-label="Loading" />}
      {planFailed && <Note>Could not build an order for this pair.</Note>}
      {p && opponent && <Plan p={p} opponent={opponent} team={team} />}
    </Block>
  )
}

type AfterCardProps = { rows: VetoFollow[] }

export function AfterCard({ rows }: AfterCardProps) {
  const after = useTop(rows, 10)
  return (
    <Card asChild className="mt-4 overflow-x-auto shadow-1 p-5">
      <section>
        <h2 className="text-base font-bold">
          <Hint
            side="right"
            tip="Their next choice after a given map left the pool; small counts are greyed"
          >
            What do they pick when a map is gone?
          </Hint>
        </h2>
        {after.rows.length === 0 ? (
          <p className="mt-3 text-muted-foreground">No repeated follow-up choice in this window.</p>
        ) : (
          <Table className="mt-3 min-w-[420px]">
            <TableHeader>
              <TableRow>
                <TableHead>When this map is gone</TableHead>
                <TableHead>They pick</TableHead>
                <TableHead className="text-right">Series</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {after.rows.map((a) => (
                <TableRow key={`${a.gone}${a.then}`} className="row-live h-9">
                  <TableCell>
                    <span className="flex items-center gap-2.5">
                      <MapImage map={a.gone} />
                      {mapTitle(a.gone)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2.5">
                      <MapImage map={a.then} />
                      {mapTitle(a.then)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Share share={a.rate} unit="series" percent />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {after.toggle}
      </section>
    </Card>
  )
}

type WindowsProps = { p: VetoPlanOut; team: string; opponent: string }

function Windows({ p, team, opponent }: WindowsProps) {
  const { name } = useTeamList()
  return (
    <span data-testid="veto-windows">
      {' '}
      Read in each team's own window: {name(team)}, {windowLabel(p.team_window)}; {name(opponent)},{' '}
      {windowLabel(p.opponent_window)}.
    </span>
  )
}

type PlanProps = { p: VetoPlanOut; team: string; opponent: string }

function Plan({ p, team, opponent }: PlanProps) {
  const { name } = useTeamList()
  if (p.order.length === 0)
    return <Note>Neither team has enough recorded vetoes to suggest an order.</Note>
  return (
    <>
      <ol data-testid="veto-order" className="space-y-2">
        {p.order.map((s) => (
          <Step
            key={s.step}
            s={s}
            who={
              s.who === VetoWho.team
                ? name(team)
                : s.who === VetoWho.opponent
                  ? name(opponent)
                  : 'Left over'
            }
          />
        ))}
      </ol>
    </>
  )
}

type StepProps = { s: VetoStep; who: string }

function Step({ s, who }: StepProps) {
  const ban = s.action === VetoAction.ban
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,5.5rem)_6rem_1fr] items-center gap-3 max-sm:grid-cols-[1.5rem_5rem_1fr]">
      <span className="xn text-faint">{s.step}</span>
      <span className="min-w-0">
        <span className="block truncate text-label text-muted-foreground">{who}</span>
        <span className="text-caption text-faint">
          {s.action === VetoAction.decider ? 'Decider' : ban ? 'Ban' : 'Pick'}
        </span>
      </span>
      {s.map ? (
        <>
          <MapImage
            map={s.map}
            width={96}
            height={42}
            className={cn('max-sm:hidden', ban && 'opacity-45 grayscale')}
          />
          <span className="min-w-0">
            <span className={cn('block font-medium', ban && 'text-muted-foreground line-through')}>
              {mapTitle(s.map)}
            </span>
            {s.rate && (
              <span className="ml-2">
                <Share share={s.rate} unit="series" percent />
              </span>
            )}
          </span>
        </>
      ) : (
        <span className="col-span-2 text-muted-foreground">No clear map</span>
      )}
    </li>
  )
}
