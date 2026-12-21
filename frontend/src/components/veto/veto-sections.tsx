import { VetoWho } from '@/api/generated'
import type { VetoFollow, VetoMap, VetoPlanOut } from '@/api/generated'
import { Block, KpiStrip, Note, Verdict } from '@/components/shared/layout'
import type { Line } from '@/components/shared/layout'
import { Hint } from '@/components/shared/hint'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { Kpi } from '@/components/shared/viz'
import { Link, useNavigate } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import { useTeamList } from '@/hooks/use-teams'
import { useTop } from '@/hooks/use-top'
import { mapTitle } from '@/lib/text/format'
import { windowLabel } from '@/lib/nav/window'
import { solid } from '@/lib/stats/shapes'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'
import { often, top } from './veto-top'
import { AfterRows, MapRates, PlanStrip } from './veto-visual'
import { Waffle } from '@/components/shared/waffle'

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
  const pick = top(maps, (m) => m.picks)
  return (
    <Block
      title="Which maps do they ban and pick?"
      sub="Each number is x of n series where the map was in the veto. Under 8 series is grey"
    >
      <MapRates maps={maps} />
      {pick && (
        <div className="mt-4">
          <Waffle share={pick.picks} unit="series" label={`Picked: ${mapTitle(pick.map)}`} />
        </div>
      )}
    </Block>
  )
}

type OrderBlockProps = {
  p?: VetoPlanOut
  planPending: boolean
  planFailed: boolean
  opponent?: string
  team: string
  maps: string[]
  gone: string[]
}

export function OrderBlock({
  p,
  planPending,
  planFailed,
  opponent,
  team,
  maps,
  gone,
}: OrderBlockProps) {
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
          'Best of three, the scouted team bans first. Pick the opponent to build the order.'
        )
      }
    >
      {!opponent && (
        <Note>
          No opponent chosen.{' '}
          <Link to="/teams/$team/opponent" params={{ team }} className="underline">
            Choose the next opponent
          </Link>{' '}
          to build the order.
        </Note>
      )}
      {opponent && <GoneMaps maps={maps} gone={gone} />}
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
    <Card asChild className="mt-(--g) overflow-x-auto shadow-1 p-(--g)">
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
          <AfterRows rows={after.rows} />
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
      <PlanStrip
        steps={p.order}
        whoName={(w) =>
          w === VetoWho.team ? name(team) : w === VetoWho.opponent ? name(opponent) : 'Left over'
        }
      />
    </>
  )
}

type GoneProps = { maps: string[]; gone: string[] }

function GoneMaps({ maps, gone }: GoneProps) {
  const navigate = useNavigate()
  const toggle = (m: string) => {
    const next = gone.includes(m) ? gone.filter((g) => g !== m) : [...gone, m]
    void navigate({ to: '.', search: (s) => ({ ...s, gone: next.join(',') || undefined }) })
  }
  return (
    <div className="mb-3">
      <div className="mb-1.5 text-label text-muted-foreground">
        Maps already gone: tick a map to take it out of the order
      </div>
      <div className="flex flex-wrap gap-1.5">
        {maps.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={gone.includes(m)}
            onClick={() => toggle(m)}
            className={cn(
              'flex h-8 items-center gap-1.5 rounded-md border border-border px-2 hover:border-primary hover:bg-accent-tint',
              gone.includes(m) && 'border-primary bg-accent-tint line-through',
            )}
          >
            <MapImage map={m} width={28} height={16} />
            {mapTitle(m)}
          </button>
        ))}
      </div>
    </div>
  )
}
