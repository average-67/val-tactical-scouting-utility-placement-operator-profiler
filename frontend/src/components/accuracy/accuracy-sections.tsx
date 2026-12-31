import { Link, useLocation } from '@tanstack/react-router'
import { Check, Minus } from 'lucide-react'
import { Pair } from '@/components/shared/charts/bars'
import { Block } from '@/components/shared/layout/block'
import { Legend } from '@/components/shared/charts/legend'
import { Share } from '@/components/shared/charts/share'
import {
  type CallRow,
  callsOf,
  TABS,
  tally,
  unitOf,
  verdictOf,
} from '@/components/accuracy/accuracy-data'
import { type Test, testOf } from '@/components/accuracy/accuracy-copy'
import { countText, isFaded } from '@/lib/stats/shapes'
import { useCarriedSearch } from '@/hooks/address/use-carried-search'
import { getSavedTeam } from '@/lib/nav/carry'
import { CLOUD9 } from '@/lib/teams/team-option'
import { cn } from '@/lib/utils'

const Mark = ({ good }: { good: boolean }) =>
  good ? (
    <Check aria-hidden className="size-4 shrink-0 text-positive" strokeWidth={3} />
  ) : (
    <Minus aria-hidden className="size-4 shrink-0 text-faint" />
  )

function tested(r: CallRow, t: Test) {
  const size = r.ours?.total ?? r.sample ?? 0
  return [
    size > 0 && `Tested on ${countText(size)} ${unitOf(r, t.on)}.`,
    t.guess && `Plain guess: ${t.guess}.`,
  ]
    .filter(Boolean)
    .join(' ')
}

const useAsked = () => useLocation({ select: (at) => at.hash })

function Call({ r }: { r: CallRow }) {
  const test = testOf(r.kind)
  const chosen = useAsked() === r.kind
  const v = verdictOf(r)
  return (
    <li
      id={r.kind}
      aria-current={chosen || undefined}
      className={cn(
        'grid scroll-mt-20 lg:scroll-mt-6 gap-x-8 gap-y-2 py-4 lg:grid-cols-2',
        chosen ? 'chosen -mx-3 rounded-md px-3' : 'first:pt-0 last:pb-0',
      )}
    >
      <div>
        <h3 className="text-section font-semibold">{test.name}</h3>
        <p>{test.right}</p>
        <p className="mt-1 text-label text-muted-foreground">{tested(r, test)}</p>
        {r.strong_teams && (
          <p className="mt-1 text-label text-muted-foreground">
            Mostly because strong teams do it.
          </p>
        )}
      </div>
      <div className="grid content-start gap-2">
        <p className="flex items-center gap-1.5 font-medium">
          <Mark good={v.good} />
          {v.text}
        </p>
        {r.ours && r.guess && (
          <div className="text-label">
            <span className="sr-only">We, then the plain guess:</span>
            <Pair a={r.ours} b={r.guess} unit={unitOf(r, test.on)} />
          </div>
        )}
        {r.in_three && r.guess_in_three && (
          <p className="text-label">
            One of our three names was right in <Share share={r.in_three} unit="" percent compact />
            , one of the guess’s three in <Share share={r.guess_in_three} unit="" percent compact />
          </p>
        )}
      </div>
    </li>
  )
}

type TabGroupProps = {
  tab: (typeof TABS)[number]
  rows: CallRow[]
}

function Calls({ rows }: { rows: CallRow[] }) {
  const pairs = rows.flatMap((r) => (r.ours && r.guess ? [r.ours, r.guess] : []))
  return (
    <>
      {pairs.length > 0 && (
        <Legend
          items={[
            { name: 'We', look: 'bg-chart-1' },
            { name: 'Guess', look: 'bg-chart-2' },
          ]}
          few={pairs.some(isFaded) && 'cases'}
        />
      )}
      <ul className="divide-y divide-border">
        {callsOf(rows).map((r) => (
          <Call key={r.kind} r={r} />
        ))}
      </ul>
    </>
  )
}
export function TabGroup({ tab, rows }: TabGroupProps) {
  const saved = getSavedTeam() ?? CLOUD9
  const search = useCarriedSearch(saved, true)
  const { good, total } = tally(rows)
  return (
    <div id={tab.key} className="scroll-mt-20 lg:scroll-mt-6">
      <Block
        mark={tab.mark}
        title={tab.label}
        lead="Each call beside a plain guess on the same question."
        sub="Every call was made from earlier games and checked on later ones it had not seen."
        aside={
          <>
            {total > 0 && `${good}/${total} better than a guess · `}
            <Link to={tab.to} params={{ team: saved }} search={search} className="go">
              Open {tab.label}
            </Link>
          </>
        }
      >
        <Calls rows={rows} />
      </Block>
    </div>
  )
}

export function HistoryCard({ rows }: { rows: CallRow[] }) {
  if (rows.length === 0) return null
  return (
    <Block
      mark="scope"
      title="What do we show only as history?"
      lead="Each was tested the same way. It does not tell the next game."
      sub="The app marks them as History only."
    >
      <Calls rows={rows} />
    </Block>
  )
}

export function CheckCard({ rows }: { rows: CallRow[] }) {
  if (rows.length === 0) return null
  return (
    <Block
      mark="shield"
      title="Do our records match GRID's?"
      lead="What the app counts from each game, beside GRID's own totals."
    >
      <ul className="divide-y divide-border">
        {rows.map((r) => {
          const test = testOf(r.kind)
          return (
            <li
              key={r.kind}
              id={r.kind}
              className="scroll-mt-20 lg:scroll-mt-6 py-4 first:pt-0 last:pb-0"
            >
              <h3 className="text-section font-semibold">{test.name}</h3>
              <p>{test.right}</p>
              {r.ours && (
                <p className="mt-1 text-label text-muted-foreground">
                  <Share share={r.ours} unit={test.on ?? 'games'} percent /> equal
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </Block>
  )
}
