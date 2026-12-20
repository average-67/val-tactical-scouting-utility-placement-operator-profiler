import { useAccuracyRows } from '@/hooks/use-accuracy'
import { STATUS_WORDS } from '@/lib/stats/accuracy-words'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Tip } from '@/components/shared/hint'
import { pageSearch } from '@/lib/nav/page-search'
import { useHabits, Side, AccuracyResult, HabitKey } from '@/api/generated'
import type { Habit, HabitsOut } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { Block, Grid2, KpiStrip, Verdict } from '@/components/shared/layout'
import { RoleIcon, SideDot } from '@/components/shared/icons'
import { useTop } from '@/hooks/use-top'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { EmptyState } from '@/components/shared/section'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { usePageMap } from '@/hooks/page-scope'
import { useTeamList } from '@/hooks/use-teams'
import { MapImage } from '@/components/shared/map-image'
import { Kpi } from '@/components/shared/viz'
import { FlagsBlock } from '@/components/habits/flags-block'
import { apart, LABEL, SHORT } from '@/lib/stats/habits'
import { live } from '@/lib/stats/shapes'
import { ok } from '@/lib/query/api'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

export const Route = createFileRoute('/teams/$team/habits')({
  validateSearch: pageSearch('window', 'map'),
  component: Habits,
})

const HELP: Record<HabitKey, string> = {
  pace: 'Rounds with the first kill in the first 20 s after the buy phase',
  trade: 'Their deaths avenged by a teammate within 5 s',
  operator_gun_buys: 'Half and full buys where they held an Operator',
  post_plant: 'Rounds won after the plant, on attack',
  spacing: 'Attackers far from the group when the spike goes down',
  pistol: 'First round of each half',
  utility_5: 'Share of their casts in the first 5 s after the buy phase',
  light_buy: 'Rounds after a lost pistol bought light, with 4,000 credits or more',
  comp: 'The five agents they field most on this map',
}
const MORE: Record<HabitKey, [string, string]> = {
  pace: ['Plays faster than the league', 'Plays slower than the league'],
  trade: ['Trades deaths more often than the league', 'Trades deaths less often than the league'],
  operator_gun_buys: [
    'Holds the Operator more than the league',
    'Holds the Operator less than the league',
  ],
  post_plant: [
    'Wins more post-plant rounds than the league',
    'Wins fewer post-plant rounds than the league',
  ],
  spacing: [
    'Spreads out more than the league at the plant',
    'Stays tighter than the league at the plant',
  ],
  pistol: ['Wins more pistol rounds than the league', 'Wins fewer pistol rounds than the league'],
  utility_5: ['Casts utility earlier than the league', 'Casts utility later than the league'],
  light_buy: [
    'Buys light after a lost pistol more than the league',
    'Buys light after a lost pistol less than the league',
  ],
  comp: ['', ''],
}

function gap(h: Habit): 1 | 0 | -1 {
  return h.seen.total < 3 ? 0 : apart(h.rate, h.league)
}

function Habits() {
  const { team } = Route.useParams()
  const { window, map } = Route.useSearch()
  const q = useHabits(team, { window, map })
  const h = ok(q.data)
  const navigate = useNavigate()
  const empty = h && h.habits.every((x) => !live(x.rate))
  const needsMap = !!h && !empty && !h.habits.find((x) => x.key === HabitKey.comp)?.comp
  const { played } = usePageMap(undefined, needsMap)
  const who = useTeamList().name(team)
  const pickMap = (m: string) => navigate({ to: '.', search: (x) => ({ ...x, map: m }) })
  return (
    <>
      <PageHead scope={scopeOf(q.data)} filters={['map']} />
      <Status pending={q.isPending} res={q.data} />
      <FlagsBlock team={team} window={window} />
      {empty && (
        <EmptyState
          what={`No habit to show${map ? ` on ${mapTitle(map)}` : ''}`}
          why="Every habit here has no rounds, or too few to publish."
          remove={
            map
              ? [
                  {
                    label: `Remove Map: ${mapTitle(map)}`,
                    run: () => navigate({ to: '.', search: (x) => ({ ...x, map: undefined }) }),
                  },
                ]
              : undefined
          }
        />
      )}
      {h && !empty && <Body h={h} who={who} maps={[...played.keys()]} onPickMap={pickMap} />}
    </>
  )
}

type MapChoiceProps = { maps: string[]; onPick: (map: string) => void }

function MapChoice({ maps, onPick }: MapChoiceProps) {
  return (
    <div role="group" aria-label="Choose a map">
      <p className="text-muted-foreground">A comp is defined on one map. Choose one:</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {maps.map((m) => (
          <Button
            key={m}
            onClick={() => onPick(m)}
            variant="outline"
            className="flex items-center gap-2 px-2 py-1 text-label"
          >
            <MapImage map={m} width={44} height={20} />
            {mapTitle(m)}
          </Button>
        ))}
      </div>
    </div>
  )
}

type BodyProps = {
  h: HabitsOut
  who: string
  maps: string[]
  onPickMap: (map: string) => void
}

function Body({ h, who, maps, onPickMap }: BodyProps) {
  const { habit } = useAccuracyRows()
  const comp = h.habits.find((x) => x.key === HabitKey.comp)
  const rows = h.habits.filter((x) => x.key !== HabitKey.comp)
  const plan = rows.filter((x) => gap(x) !== 0 && habit(x.key, x.side) === AccuracyResult.holds_up)
  const lines: Line[] = plan.slice(0, 3).map((x) => ({
    lead: `${who} ${MORE[x.key][gap(x) === 1 ? 0 : 1].replace(/^./, (c) => c.toLowerCase())}${x.side ? ` on ${sideWord(x.side)}` : ''}.`,
    rest: (
      <>
        <Share share={x.rate} unit="rounds" percent /> against{' '}
        <Share share={x.league} unit="rounds" percent /> for the league.
      </>
    ),
  }))
  const kpi = [HabitKey.pace, HabitKey.trade, HabitKey.post_plant, HabitKey.pistol].flatMap(
    (k) => rows.find((x) => x.key === k && x.side !== Side.defender) ?? [],
  )
  const all = useTop(rows, 10)
  const name = (x: Habit) => `${LABEL[x.key]}${x.side ? `, ${sideWord(x.side)}` : ''}`
  const lead = comp?.comp?.[0]
  return (
    <>
      <Verdict
        lines={lines}
        empty="No habit stands out from the league in this window: none is seen in 3 or more maps and held up in the test."
        image={lead && <AgentIcon name={lead} size={150} className="rounded-none bg-transparent" />}
      />
      <KpiStrip>
        {kpi.map((x) => (
          <Kpi
            key={`${x.key}${x.side}`}
            label={name(x)}
            share={x.rate}
            unit="rounds"
            league={x.league}
          />
        ))}
      </KpiStrip>
      <Grid2>
        <Block
          title="Where do they differ from the league?"
          sub="Each habit as a share of its rounds; the tick marks the league (every other team, same window and map)"
        >
          <BarList
            items={rows.map((x) => ({
              key: `${x.key}${x.side}`,
              label: SHORT[x.key],
              icon: x.side ? <SideDot side={x.side} /> : undefined,
              share: x.rate,
              ref: x.league,
              hint: `${HELP[x.key]}. `,
            }))}
          />
        </Block>
        <div className="space-y-6">
          <Block
            title="Which agents do they field here?"
            sub={comp?.comp ? LABEL.comp : 'Their top comp on one map'}
          >
            {comp?.comp ? (
              <>
                <ul className="flex flex-wrap gap-3">
                  {comp.comp.map((a) => (
                    <li key={a} className="flex flex-col items-center gap-1">
                      <AgentIcon name={a} size={56} />
                      <span className="flex items-center gap-1 text-label text-muted-foreground">
                        <RoleIcon agent={a} size={14} />
                        {capitalise(a)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-muted-foreground">
                  Played in <Share share={comp.rate} unit="maps" percent />
                </p>
              </>
            ) : (
              <MapChoice maps={maps} onPick={onPickMap} />
            )}
          </Block>
          <Block
            title="Which habits carry to later games?"
            sub="Tested on every team in the league: does the habit in early games come back later?"
          >
            <ul className="space-y-1.5">
              {rows.map((x) => (
                <li key={`${x.key}${x.side}`} className="flex items-center justify-between gap-3">
                  <span className="truncate text-muted-foreground">{name(x)}</span>
                  <span
                    className={
                      habit(x.key, x.side) === AccuracyResult.holds_up
                        ? 'font-medium'
                        : 'text-faint'
                    }
                  >
                    {STATUS_WORDS[habit(x.key, x.side) ?? 'too_few_games']}
                  </span>
                </li>
              ))}
            </ul>
          </Block>
        </div>
      </Grid2>
      <Card asChild className="mt-4 overflow-x-auto shadow-1 p-5">
        <section>
          <h2 className="text-section font-semibold">Every habit against the league</h2>
          <Table className="mt-3 min-w-[640px]">
            <TableHeader>
              <TableRow>
                <TableHead>Habit</TableHead>
                <TableHead>Side</TableHead>
                <TableHead className="text-right">Team</TableHead>
                <TableHead className="text-right">League</TableHead>
                <TableHead className="text-right">Seen in maps</TableHead>
                <TableHead className="pl-6">Carries to later games</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {all.rows.map((x) => (
                <TableRow key={`${x.key}${x.side}`} className="row-live h-9">
                  <Tip tip={HELP[x.key]}>
                    <TableCell>{LABEL[x.key]}</TableCell>
                  </Tip>
                  <TableCell>
                    {x.side ? (
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <SideDot side={x.side} />
                        {capitalise(sideWord(x.side))}
                      </span>
                    ) : (
                      <span className="text-faint">Both</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Share share={x.rate} unit="rounds" percent />
                  </TableCell>
                  <TableCell className="text-right">
                    <Share share={x.league} unit="rounds" percent />
                  </TableCell>
                  <TableCell className="text-right">
                    <Share share={x.seen} unit="maps" percent compact />
                  </TableCell>
                  <TableCell className="pl-6 text-muted-foreground">
                    {STATUS_WORDS[habit(x.key, x.side) ?? 'too_few_games']}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {all.toggle}
        </section>
      </Card>
    </>
  )
}
