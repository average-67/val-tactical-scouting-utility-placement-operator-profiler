import { Link } from '@tanstack/react-router'
import { Check, X } from 'lucide-react'
import { GAMES } from '@/components/accuracy/accuracy-copy'
import { type CallRow, callsOf, tabOfKind, TABS, tally } from '@/components/accuracy/accuracy-data'
import { Block } from '@/components/shared/layout'
import { cn } from '@/lib/utils'

type Square = 'read' | 'hidden' | 'called' | 'right' | 'wrong'

const EARLIER: Square[] = ['read', 'read', 'read', 'read']

const STEPS: { title: string; text: string; later: Square[] }[] = [
  {
    title: 'Read the earlier games',
    text: 'The later games stay hidden.',
    later: ['hidden', 'hidden', 'hidden', 'hidden'],
  },
  {
    title: 'Make the call',
    text: 'The same rule the pages use.',
    later: ['called', 'called', 'called', 'called'],
  },
  {
    title: 'Open the later games',
    text: 'Count how often the call was right.',
    later: ['right', 'right', 'wrong', 'right'],
  },
  {
    title: 'Try a plain guess',
    text: 'On the same games. A good call beats it by more than luck.',
    later: ['wrong', 'right', 'wrong', 'wrong'],
  },
]

const LOOK: Record<Square, string> = {
  read: 'bg-track',
  hidden: 'border border-dashed border-input',
  called: 'border border-input text-muted-foreground',
  right: 'bg-positive text-card',
  wrong: 'border border-input text-muted-foreground',
}

const Games = ({ later }: { later: Square[] }) => (
  <span aria-hidden className="flex gap-1">
    {[...EARLIER, ...later].map((s, i) => (
      <span
        key={i}
        className={cn(
          'grid size-[18px] place-items-center rounded-sm text-caption',
          i === EARLIER.length && 'ml-1.5',
          LOOK[s],
        )}
      >
        {s === 'called' && '?'}
        {s === 'right' && <Check className="size-3" strokeWidth={3} />}
        {s === 'wrong' && <X className="size-3" />}
      </span>
    ))}
  </span>
)

export function HowWeCheck() {
  return (
    <Block
      mark="crosshair"
      title="How do we check a call?"
      lead="Four steps. One square is one game."
      sub="The same steps for every call, in time order, so a call never sees the games it is checked on."
    >
      <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.title} className="grid content-start gap-2">
            <Games later={s.later} />
            <span>
              <span className="block font-heading text-section font-semibold">
                {i + 1}. {s.title}
              </span>
              <span className="block text-label text-muted-foreground">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </Block>
  )
}

export function GamesTested() {
  return (
    <Block
      mark="pin"
      title="Which games did we use?"
      lead="Pro games from GRID, since January 2025."
      sub="Results and line-ups for all of them, round by round detail for a part."
    >
      <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {GAMES.map((g) => (
          <li key={g.title}>
            <span className="block font-label text-kpi-sm font-bold">{g.size}</span>
            <span className="block font-heading text-section font-semibold">{g.title}</span>
            <span className="block text-label text-muted-foreground">{g.text}</span>
          </li>
        ))}
      </ul>
    </Block>
  )
}

/** One square per call: filled when it beat the guess. */
export function Scoreboard({ rows }: { rows: CallRow[] }) {
  const { good, total } = tally(rows)
  return (
    <Block
      mark="shield"
      title={`${good} of ${total} calls did better than a guess`}
      lead="One square is one call. Filled: it beat a guess. Empty: History only."
      sub="Filled calls carry the Tested mark in the app. The others are shown just as what happened."
    >
      <ul className="grid gap-x-8 gap-y-3 xl:grid-cols-2">
        {TABS.map((t) => {
          const calls = callsOf(rows.filter((r) => tabOfKind(r.kind) === t.key))
          if (calls.length === 0) return null
          const mine = tally(calls)
          return (
            <li key={t.key} className="grid grid-cols-[8.5rem_1fr_auto] items-center gap-3">
              <Link to="/accuracy" hash={t.key} className="go">
                {t.label}
              </Link>
              <span aria-hidden className="flex flex-wrap gap-1">
                {calls.map((r) => (
                  <span
                    key={r.kind}
                    className={cn(
                      'size-2.5 rounded-[2px]',
                      r.better ? 'bg-positive' : 'border border-input',
                    )}
                  />
                ))}
              </span>
              <span className="text-label text-muted-foreground">
                {mine.good}/{mine.total}
              </span>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}
