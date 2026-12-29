import { Link, useLocation } from '@tanstack/react-router'
import { Check, Minus } from 'lucide-react'
import type { HistoryKind } from '@/api/generated'
import { Pair } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import {
  type CallRow,
  callsOf,
  TABS,
  tally,
  unitOf,
  verdictOf,
} from '@/components/accuracy/accuracy-data'
import { FAMILIES, HISTORY, type Test, testOf } from '@/components/accuracy/accuracy-copy'
import { countText, fraction, isFaded, percentText } from '@/lib/stats/shapes'
import { useCarriedSearch } from '@/hooks/use-carried-search'
import { getSavedTeam } from '@/lib/nav/carry'
import { CLOUD9 } from '@/lib/teams/team-option'
import { cn } from '@/lib/utils'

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
  const size = low === high ? countText(high) : `${countText(low)} to ${countText(high)}`
  return [
    sizes.length > 0 && `Tested on ${size} ${unitOf(rows[0], t.on)}.`,
    t.guess && `Plain guess: ${t.guess}.`,
    t.note,
  ]
    .filter(Boolean)
    .join(' ')
}

const useAsked = () => useLocation({ select: (at) => at.hash })

type CallProps = { rows: CallRow[]; test: Test }

function Call({ rows, test }: CallProps) {
  const [r] = rows
  const many = rows.length > 1
  const asked = useAsked()
  const chosen = !many && asked === r.kind
  const v = verdictOf(r)
  const passed = rows.filter((x) => x.better).length
  return (
    <li
      id={many ? undefined : r.kind}
      aria-current={chosen || undefined}
      className={cn(
        'grid scroll-mt-20 lg:scroll-mt-6 gap-x-8 gap-y-2 py-4 lg:grid-cols-2',
        chosen ? 'chosen -mx-3 rounded-md px-3' : 'first:pt-0 last:pb-0',
      )}
    >
      <div>
        <h3 className="font-sans font-medium tracking-normal">{test.name}</h3>
        <p>{test.right}</p>
        <p className="mt-1 text-label text-muted-foreground">{tested(rows, test)}</p>
      </div>
      <div className="grid content-start gap-2">
        <p className="flex items-center gap-1.5 font-medium">
          <Mark good={many ? passed > 0 : v.good} />
          {many ? `${passed} of ${rows.length} better than a guess` : v.text}
        </p>
        {many && (
          <ul className="flex flex-wrap gap-x-2 gap-y-1">
            {rows.map((x) => (
              <li
                key={x.kind}
                id={x.kind}
                aria-current={asked === x.kind || undefined}
                className={cn(
                  'flex scroll-mt-20 lg:scroll-mt-6 items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-label',
                  asked === x.kind && 'chosen',
                )}
              >
                <Mark good={x.better} />
                {testOf(x.kind).name}
                <span className="sr-only">{verdictOf(x).text}</span>
              </li>
            ))}
          </ul>
        )}
        {r.ours && r.guess && (
          <div className="text-label">
            <span className="sr-only">We, then the plain guess:</span>
            <Pair a={r.ours} b={r.guess} />
          </div>
        )}
        {r.in_three && (
          <p className="text-label">
            One of our three names was right in <strong>{percentText(r.in_three)}</strong>{' '}
            <span className="xn">{fraction(r.in_three)}</span>
          </p>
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
  const paired = groups.flatMap(([r]) => (r.ours && r.guess ? [r.ours, r.guess] : []))
  return (
    <div id={tab.key} className="scroll-mt-20 lg:scroll-mt-6">
      <Block
        mark={tab.mark}
        title={tab.label}
        lead="Each call beside a plain guess on the same later games."
        sub="Every call was made from earlier games and checked on later ones it had not seen."
        aside={
          <span className="ml-auto text-label text-muted-foreground">
            {total > 0 && `${good} of ${total} better than a guess · `}
            <Link to={tab.to} params={{ team: saved }} search={search} className="go">
              Open {tab.label}
            </Link>
          </span>
        }
      >
        {paired.length > 0 && (
          <Legend
            items={[
              { name: 'We', look: 'bg-chart-1' },
              { name: 'Guess', look: 'bg-chart-2' },
            ]}
            few={paired.some(isFaded) && 'cases'}
          />
        )}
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
      <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
        {kinds.map((k) => (
          <li key={k}>{HISTORY[k]}</li>
        ))}
      </ul>
    </Block>
  )
}
