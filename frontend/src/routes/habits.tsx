import { createFileRoute } from '@tanstack/react-router'
import { useHabits } from '@/api/generated'
import type { Habit, HabitKey, HabitsOut } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { MapSelect } from '@/components/scout/pickers'
import { RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'
import { solid } from '@/lib/rate'

export const Route = createFileRoute('/habits')({ component: Habits })

const LABEL: Record<HabitKey, string> = {
  pace: 'Early first kill',
  trade: 'Deaths traded within 5 s',
  operator: 'Gun rounds with an Operator',
  post_plant: 'Post-plant rounds won',
  spacing: 'Attackers spread out at the plant',
  pistol: 'Pistol rounds won',
  comp: 'Top agent comp',
}
const HELP: Record<HabitKey, string> = {
  pace: 'Rounds with the first kill in the first 20 s after the buy phase',
  trade: 'Their deaths avenged by a teammate within 5 s',
  operator: 'Half and full buys where they held an Operator',
  post_plant: 'Rounds won after the plant, on attack',
  spacing: 'Attackers far from the group when the spike goes down',
  pistol: 'First round of each half',
  comp: 'The five agents they field most on this map',
}
// more / fewer reads for the verdict sentence, per habit
const MORE: Record<HabitKey, [string, string]> = {
  pace: ['Plays faster than the league', 'Plays slower than the league'],
  trade: ['Trades deaths more often than the league', 'Trades deaths less often than the league'],
  operator: ['Holds the Operator more than the league', 'Holds the Operator less than the league'],
  post_plant: ['Wins more post-plant rounds than the league', 'Wins fewer post-plant rounds than the league'],
  spacing: ['Spreads out more than the league at the plant', 'Stays tighter than the league at the plant'],
  pistol: ['Wins more pistol rounds than the league', 'Wins fewer pistol rounds than the league'],
  comp: ['', ''],
}

/** 1: clearly above the league (ranges do not overlap), -1: clearly below, 0: no clear gap or too few rounds. */
function gap(h: Habit): 1 | 0 | -1 {
  const [r, l] = [h.rate, h.league]
  if (h.seen.n < 3 || !solid(r) || !solid(l) || r.low === null || r.high === null || l.low === null || l.high === null) return 0
  return r.low > l.high ? 1 : r.high < l.low ? -1 : 0
}

function Habits() {
  const { team, window, map } = Route.useSearch()
  const q = useHabits(team, { window, map })
  const h = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead>
        <MapSelect />
      </PageHead>
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {h && <Body h={h} />}
    </>
  )
}

function Body({ h }: { h: HabitsOut }) {
  const comp = h.habits.find((x) => x.key === 'comp')
  const rows = h.habits.filter((x) => x.key !== 'comp')
  const plan = rows.filter((x) => gap(x) !== 0 && x.repeats)
  return (
    <>
      <Section title="Plan for" sub="Clearly different from the league, seen in 3 or more maps, and a kind of habit that carried to later games">
        {plan.length === 0 ? (
          <p className="text-muted-foreground">Nothing stands out from the league in this window.</p>
        ) : (
          <ol className="border-t border-border">
            {plan.map((x) => (
              <li key={`${x.key}${x.side}`} className="border-b border-border py-2.5 text-muted-foreground">
                <b className="mr-1.5 font-semibold text-foreground">
                  {MORE[x.key][gap(x) === 1 ? 0 : 1]}
                  {x.side && ` on ${x.side === 'attacker' ? 'attack' : 'defence'}`}.
                </b>
                <RateText rate={x.rate} /> against <RateText rate={x.league} /> for the league.
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section title="Every habit against the league" sub="The league is every other team in the same window and map">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Habit</th>
              <th className="py-1.5 font-medium">Side</th>
              <th className="py-1.5 text-right font-medium">Team</th>
              <th className="py-1.5 text-right font-medium">League</th>
              <th className="py-1.5 text-right font-medium">Seen in maps</th>
              <th className="py-1.5 pl-6 font-medium">Carries to later games</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => (
              <tr key={`${x.key}${x.side}`} className="h-9 border-b border-border hover:bg-accent">
                <td title={HELP[x.key]}>{LABEL[x.key]}</td>
                <td>
                  {x.side ? (
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span className={`size-2 rounded-full ${x.side === 'attacker' ? 'bg-side-1' : 'bg-side-2'}`} />
                      {x.side === 'attacker' ? 'Attack' : 'Defence'}
                    </span>
                  ) : (
                    <span className="text-faint">Both</span>
                  )}
                </td>
                <td className="text-right">
                  <RateText rate={x.rate} />
                </td>
                <td className="text-right">
                  <RateText rate={x.league} />
                </td>
                <td className="text-right">
                  <RateText rate={x.seen} compact />
                </td>
                <td className="pl-6 text-muted-foreground">{x.repeats ? 'Yes, tested' : 'History only'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      {comp?.comp && (
        <Section title="Top comp on this map" sub={LABEL.comp}>
          <div className="flex items-center gap-3">
            {comp.comp.map((a) => (
              <AgentIcon key={a} name={a} size={40} />
            ))}
            <span className="text-muted-foreground">
              Played in <RateText rate={comp.rate} />
            </span>
          </div>
        </Section>
      )}
    </>
  )
}
