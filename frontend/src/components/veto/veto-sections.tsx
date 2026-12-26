import { VetoAction, VetoWho } from '@/api/generated'
import type { VetoFollow, VetoMap, VetoPlanOut, VetoStep } from '@/api/generated'
import { Block, Note, Verdict } from '@/components/shared/layout'
import { Hint } from '@/components/shared/hint'
import { HoldsUp } from '@/components/shared/holds-up'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { Link, useNavigate } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import { useTeamList } from '@/hooks/use-teams'
import { useTop } from '@/hooks/use-top'
import { mapTitle } from '@/lib/text/format'
import { windowLabel } from '@/lib/nav/window'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'
import { often } from './veto-top'
import { AfterRows, MapRates, PlanStrip } from './veto-visual'

const expected = (order: VetoStep[] = []) => {
  const maps = order
    .filter((s) => s.action !== VetoAction.ban && s.map)
    .map((s) => mapTitle(s.map!))
  return maps.length > 1
    ? {
        lead: `Expect ${maps.slice(0, -1).join(', ')} and ${maps.at(-1)}.`,
        rest: 'The two likeliest picks, then the map left over.',
      }
    : undefined
}

type VetoVerdictProps = { who: string; ban?: VetoMap; pick?: VetoMap; order?: VetoStep[] }

export const VetoVerdict = ({ who, ban, pick, order }: VetoVerdictProps) => {
  const { row } = useAccuracyRows()
  return (
    <Verdict
      line={
        expected(order) ??
        (ban
          ? {
              lead: `${who} ${often(ban.first_bans).toLowerCase()} bans ${mapTitle(ban.map)} first${pick ? ` and picks ${mapTitle(pick.map)}` : ''}.`,
              rest: (
                <>
                  Banned first in <Share share={ban.first_bans} unit="series" percent />
                  {pick && (
                    <>
                      , picked in <Share share={pick.picks} unit="series" percent />
                    </>
                  )}
                  .
                </>
              ),
            }
          : pick && {
              lead: `${who} ${often(pick.picks).toLowerCase()} picks ${mapTitle(pick.map)}.`,
              rest: <Share share={pick.picks} unit="series" percent />,
            })
      }
      empty="No first ban or pick repeated in two series or more."
    >
      {!expected(order) && ban && (
        <HoldsUp row={row('veto_first_ban')} unit="bans" label="First ban" />
      )}
    </Verdict>
  )
}

export const MapsBlock = ({ maps }: { maps: VetoMap[] }) => (
  <Block
    mark="ban"
    title="Which maps do they ban and pick?"
    sub="Out of the series where the map was in the veto. Grey: under 8 series."
    lead="Redder: it happens in more of their series."
  >
    <MapRates maps={maps} />
  </Block>
)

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
  const { name } = useTeamList()
  const { row } = useAccuracyRows()
  return (
    <Block
      mark="pin"
      title="What order does the veto take?"
      sub={
        opponent ? (
          <>
            Built from what each team did before.
            {p && <Windows p={p} team={team} opponent={opponent} />}
          </>
        ) : (
          'Built from what each team did before.'
        )
      }
      lead={opponent && `The likely best of three if ${name(team)} bans first.`}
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
      {planPending && <Skeleton role="status" className="h-24" aria-label="Loading" />}
      {planFailed && <Note>Could not build an order for this pair.</Note>}
      {p && opponent && <Plan p={p} opponent={opponent} team={team} />}
      {opponent && p?.order[0]?.map && (
        <HoldsUp row={row('veto_first_ban')} unit="bans" label="First ban" />
      )}
      {opponent && <GoneMaps maps={maps} gone={gone} />}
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
    <div className="mt-4">
      <div className="mb-1.5 text-label text-muted-foreground" id="gone-maps">
        Remove a map that is already gone
      </div>
      <div role="group" aria-labelledby="gone-maps" className="flex flex-wrap gap-1.5">
        {maps.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={gone.includes(m)}
            onClick={() => toggle(m)}
            className={cn(
              'press flex h-8 items-center gap-1.5 rounded-md bg-raised px-2 hover:bg-secondary',
              gone.includes(m) && 'line-through',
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
