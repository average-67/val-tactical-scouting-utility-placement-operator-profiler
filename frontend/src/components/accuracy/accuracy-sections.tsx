import { Link } from '@tanstack/react-router'
import type { AccuracyHabit, AccuracyRow } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { SideDot, WeaponImage } from '@/components/shared/icons'
import {
  isRateTest,
  kindWeapon,
  rateSample,
  SAYS,
  TABS,
  verdictOf,
} from '@/components/accuracy/accuracy-data'
import { Card } from '@/components/ui/card'
import { historyWords, kindWords, STATUS_WORDS } from '@/lib/stats/accuracy-words'
import { LABEL } from '@/lib/stats/habits'
import { percentOf, type Share } from '@/lib/stats/shapes'
import { getSavedTeam } from '@/lib/teams/saved-team'
import { CLOUD9 } from '@/lib/teams/team-option'

type Counted = AccuracyRow & { ours: Share; guess: Share }
const counted = (r: AccuracyRow): r is Counted => !!r.ours && !!r.guess

const ofN = (s: Share) => `${s.count} of ${s.total} (${percentOf(s)}%)`

const Bar = ({ share, cls }: { share: Share; cls: string }) => (
  <span className="relative block h-2 overflow-hidden rounded-full bg-track">
    <span
      className={`bar-fill absolute inset-y-0 left-0 block ${cls}`}
      style={{ width: `${percentOf(share)}%` }}
    />
  </span>
)

// a sentence that only repeats the title is left out
const sameWords = (a: string, b: string) =>
  a.toLowerCase().replace(/[^a-z]/g, '') === b.toLowerCase().replace(/[^a-z]/g, '')

function Call({ r }: { r: AccuracyRow }) {
  const w = kindWeapon(r.kind)
  const v = verdictOf(r)
  const sample = rateSample(r)
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="flex items-center gap-2">
          {w && <WeaponImage weapon={w} width={28} />}
          <span className="font-medium">{kindWords(r.kind)}</span>
        </span>
        <span className={v.good ? 'font-medium' : 'text-muted-foreground'}>{v.text}</span>
      </span>
      {SAYS[r.kind] && !sameWords(SAYS[r.kind], kindWords(r.kind)) && (
        <span className="block text-label text-muted-foreground">{SAYS[r.kind]}</span>
      )}
      {counted(r) ? (
        <span className="mt-2 grid grid-cols-1 gap-x-4 gap-y-2 text-label sm:grid-cols-2">
          <span className="grid gap-1">
            <Bar share={r.ours} cls="bg-chart-1" />
            <span>Right in {ofN(r.ours)} later tries</span>
          </span>
          <span className="grid gap-1">
            <Bar share={r.guess} cls="bg-chart-2" />
            <span className="text-muted-foreground">A guess: {ofN(r.guess)}</span>
          </span>
        </span>
      ) : (
        isRateTest(r) && (
          <span className="mt-1 block text-label text-muted-foreground">
            {r.better ? 'Held up' : 'Did not hold up'} on later games it never saw
            {sample && `, ${sample} tested`}.
          </span>
        )
      )}
    </li>
  )
}

function HabitRow({ h }: { h: AccuracyHabit }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
      <span className="flex items-center gap-2">
        {h.side ? <SideDot side={h.side} /> : null}
        {LABEL[h.habit]}
        <span className="text-label text-muted-foreground">comes back in later games</span>
      </span>
      <span className={h.result === 'holds_up' ? 'font-medium' : 'text-muted-foreground'}>
        {h.result === 'holds_up' ? 'Better than a guess' : STATUS_WORDS[h.result]}
      </span>
    </li>
  )
}

type TabGroupProps = {
  tab: (typeof TABS)[number]
  rows: AccuracyRow[]
  habits: AccuracyHabit[]
}

export function TabGroup({ tab, rows, habits }: TabGroupProps) {
  const team = getSavedTeam() ?? CLOUD9
  const good = rows.filter((r) => r.better).length
  return (
    <Block
      title={tab.label}
      aside={
        <span className="text-label text-muted-foreground">
          {good} of {rows.length} calls better than a guess ·{' '}
          <Link to={tab.to} params={{ team }} className="underline underline-offset-2">
            Open {tab.label}
          </Link>
        </span>
      }
    >
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <Call key={r.kind} r={r} />
        ))}
        {habits.map((h) => (
          <HabitRow key={`${h.habit}${h.side}`} h={h} />
        ))}
      </ul>
    </Block>
  )
}

export function RecordCard({ kinds }: { kinds: string[] }) {
  if (kinds.length === 0) return null
  return (
    <Card asChild className="mt-(--g) p-(--g) shadow-1">
      <section>
        <h2 className="text-base font-bold">Shown as a record</h2>
        <p className="mt-1 text-label text-muted-foreground">
          These show what happened. They make no call, so there is nothing to check.
        </p>
        <p className="mt-3">{kinds.map(historyWords).join(', ')}.</p>
      </section>
    </Card>
  )
}
