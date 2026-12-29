import { Link } from '@tanstack/react-router'
import { Check, Minus } from 'lucide-react'
import type { HistoryKind } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import {
  type CallRow,
  callsOf,
  TABS,
  tally,
  unitOf,
  verdictOf,
} from '@/components/accuracy/accuracy-data'
import { FAMILIES, HISTORY, type Test, testOf } from '@/components/accuracy/accuracy-copy'
import { percentOf, type Share } from '@/lib/stats/shapes'
import { useCarriedSearch } from '@/components/app/sidebar-context'
import { getSavedTeam } from '@/lib/nav/carry'
import { CLOUD9 } from '@/lib/teams/team-option'
import { cn } from '@/lib/utils'

const count = (n: number) => n.toLocaleString('en-US')

type ResultProps = { who: string; share: Share; ours?: boolean }

const Result = ({ who, share, ours }: ResultProps) => (
  <span className="grid grid-cols-[3rem_1fr_9.5rem] items-center gap-3">
    <span className={ours ? 'font-medium' : 'text-muted-foreground'}>{who}</span>
    <span className="relative block h-2 overflow-hidden rounded-full bg-track">
      <span
        className={cn('bar-fill absolute inset-y-0 left-0', ours ? 'bg-chart-1' : 'bg-chart-2')}
        style={{ width: `${percentOf(share)}%` }}
      />
    </span>
    <span className={ours ? undefined : 'text-muted-foreground'}>
      <b className="font-medium">{percentOf(share)}%</b> {count(share.count)}/{count(share.total)}
    </span>
  </span>
)

const Mark = ({ good }: { good: boolean }) =>
  good ? (
    <Check aria-hidden className="size-4 shrink-0 text-chart-1" strokeWidth={3} />
  ) : (
    <Minus aria-hidden className="size-4 shrink-0 text-faint" />
  )

/** "Tested on 64,289 bans. Plain guess: the league's five most banned champions." */
function tested(rows: CallRow[], t: Test) {
  const sizes = rows.map((r) => r.ours?.total ?? r.sample ?? 0).filter((n) => n > 0)
  const [low, high] = [Math.min(...sizes), Math.max(...sizes)]
  const size = low === high ? count(high) : `${count(low)} to ${count(high)}`
  return [
    sizes.length > 0 && `Tested on ${size} ${unitOf(rows[0], t.on)}.`,
    t.guess && `Plain guess: ${t.guess}.`,
    t.note,
  ]
    .filter(Boolean)
    .join(' ')
}

type CallProps = { rows: CallRow[]; test: Test }

function Call({ rows, test }: CallProps) {
  const [r] = rows
  const many = rows.length > 1
  const v = verdictOf(r)
  const passed = rows.filter((x) => x.better).length
  return (
    <li
      id={many ? undefined : r.kind}
      className="grid scroll-mt-6 gap-x-8 gap-y-2 py-4 first:pt-0 last:pb-0 lg:grid-cols-2"
    >
      <div>
        <h3 className="font-medium">{test.name}</h3>
        <p>{test.right}</p>
        <p className="mt-1 text-label text-muted-foreground">{tested(rows, test)}</p>
      </div>
      <div className="grid content-start gap-2">
        <p className="flex items-center gap-1.5 font-medium">
          <Mark good={many ? passed > 0 : v.good} />
          {many ? `${passed} of ${rows.length} better than a guess` : v.text}
        </p>
        {many && (
          <ul className="flex flex-wrap gap-2">
            {rows.map((x) => (
              <li
                key={x.kind}
                id={x.kind}
                className="flex scroll-mt-6 items-center gap-1.5 rounded-md bg-raised px-2.5 py-1 text-label"
              >
                <Mark good={x.better} />
                {testOf(x.kind).name}
                <span className="sr-only">{verdictOf(x).text}</span>
              </li>
            ))}
          </ul>
        )}
        {r.ours && r.guess && (
          <div className="grid gap-1 text-label">
            <Result who="We" share={r.ours} ours />
            <Result who="Guess" share={r.guess} />
          </div>
        )}
      </div>
    </li>
  )
}

// the calls, then the chances; the calls of one family share a row
function grouped(rows: CallRow[]) {
  const calls = callsOf(rows)
  const out = new Map<string, CallRow[]>()
  for (const r of [...calls, ...rows.filter((x) => !calls.includes(x))]) {
    const key = testOf(r.kind).family ?? r.kind
    out.set(key, [...(out.get(key) ?? []), r])
  }
  return [...out.values()]
}

type TabGroupProps = {
  tab: (typeof TABS)[number]
  rows: CallRow[]
}

export function TabGroup({ tab, rows }: TabGroupProps) {
  const saved = getSavedTeam() ?? CLOUD9
  const search = useCarriedSearch(saved, true)
  const { good, total } = tally(rows)
  const groups = grouped(rows)
  return (
    <div id={tab.key} className="scroll-mt-6">
      <Block
        mark={tab.mark}
        title={tab.label}
        lead="Each call beside a plain guess on the same later games."
        sub="Every call was made from earlier games and checked on later ones it had not seen."
        aside={
          <span className="text-label text-muted-foreground">
            {total > 0 && `${good} of ${total} better than a guess · `}
            <Link
              to={tab.to}
              params={{ team: saved }}
              search={search}
              className="underline underline-offset-2"
            >
              Open {tab.label}
            </Link>
          </span>
        }
      >
        <ul className="divide-y divide-border">
          {groups.map((found) => {
            const test = testOf(found[0].kind)
            return (
              <Call
                key={found[0].kind}
                rows={found}
                test={found.length > 1 && test.family ? FAMILIES[test.family] : test}
              />
            )
          })}
        </ul>
      </Block>
    </div>
  )
}

export function RecordCard({ kinds }: { kinds: HistoryKind[] }) {
  if (kinds.length === 0) return null
  return (
    <Block
      mark="scope"
      title="What did we not test?"
      lead="These only show what happened, so there is no call to check."
      sub="The app marks them as History only."
    >
      <ul className="flex flex-wrap gap-2 text-label">
        {kinds.map((k) => (
          <li key={k} className="rounded-md bg-raised px-2.5 py-1">
            {HISTORY[k]}
          </li>
        ))}
      </ul>
    </Block>
  )
}
