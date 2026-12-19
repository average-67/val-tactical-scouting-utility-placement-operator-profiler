import { useState } from 'react'
import { useReplay } from '@/api/generated'
import type { ReplayEntry, ReplayOut, ReplayStep } from '@/api/generated'
import { Block, Note } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { useTeamList } from '@/hooks/use-teams'
import { useTop } from '@/hooks/use-top'
import { ok } from '@/lib/query/api'
import { EVIDENCE, stepLabel } from '@/lib/stats/veto'
import { mapTitle } from '@/lib/text/format'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import { FailedNote } from './failed-note'
import { Skeleton } from '@/components/ui/skeleton'

const SUB =
  'Pick a past series to see what the plan would have named before it, set against the maps that were played. History, not a forecast.'

const loading = <Skeleton role="status" className="h-24" aria-label="Loading" />

type PickerProps = {
  matches: ReplayEntry[]
  value?: string
  onPick: (key: string) => void
}

function Picker({ matches, value, onPick }: PickerProps) {
  const { name } = useTeamList()
  const top = useTop(matches, 5)
  return (
    <>
      <ul className="space-y-1">
        {top.rows.map((m) => (
          <li key={m.key}>
            <button
              type="button"
              aria-pressed={value === m.key}
              onClick={() => onPick(m.key)}
              className={cn(
                'flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-input px-3 text-left hover:border-brand focus-visible:outline-2 focus-visible:outline-ring',
                value === m.key && 'border-primary bg-accent-tint',
              )}
            >
              <span className="min-w-0 truncate">
                {m.date} vs {name(m.opponent)}
              </span>
              <span className="xn shrink-0">
                {m.hit.hidden
                  ? 'hidden: too few games to publish'
                  : m.hit.n === 0
                    ? 'no maps named'
                    : `${m.hit.x}/${m.hit.n} steps`}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {top.toggle}
    </>
  )
}

type StepProps = { s: ReplayStep }

function Step({ s }: StepProps) {
  const missed = s.hit === false
  return (
    <li className="grid grid-cols-[5rem_1fr_auto] items-start gap-3 py-2">
      <span className="text-label text-muted-foreground">{stepLabel(s.kind, s.who)}</span>
      <span className="min-w-0">
        {s.shown.length > 0 ? (
          <span className="flex flex-wrap items-center gap-2">
            {s.shown.map((m) => (
              <span key={m} className="flex min-w-0 items-center gap-2">
                <MapImage map={m} width={44} height={20} />
                <span className="truncate">{mapTitle(m)}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="text-muted-foreground">No map named</span>
        )}
        <span className="mt-0.5 block text-label text-muted-foreground">
          Played {s.played.map(mapTitle).join(', ')}
        </span>
      </span>
      <span className="text-right">
        <span className={cn('block font-medium', missed && 'text-muted-foreground')}>
          {s.hit === null ? 'No call' : s.hit ? 'Hit' : 'Miss'}
        </span>
        <Tip tip="Steps hit so far">
          <span className="xn">
            {s.running.x}/{s.running.n}
          </span>
        </Tip>
      </span>
    </li>
  )
}

type StepsProps = { r: ReplayOut }

function Steps({ r }: StepsProps) {
  const { name } = useTeamList()
  return (
    <div className="mt-4">
      <p className="font-medium">
        {r.hit.hidden
          ? 'hidden: too few games to publish'
          : r.hit.n === 0
            ? `The plan named no map before the series against ${name(r.opponent)}.`
            : `The plan would have named ${r.hit.x} of ${r.hit.n} maps right against ${name(r.opponent)}.`}
      </p>
      <ol data-testid="replay-steps" className="mt-2 divide-y divide-border">
        {r.steps.map((s) => (
          <Step key={s.step} s={s} />
        ))}
      </ol>
    </div>
  )
}

type ReplayProps = { team: string }

export function Replay({ team }: ReplayProps) {
  const [picked, setPicked] = useState<string>()
  const index = useReplay(team)
  const matches = ok(index.data)
  const list = matches && 'matches' in matches ? matches.matches : []
  const series = picked ?? list[0]?.key
  const one = useReplay(team, { series }, { query: { enabled: !!series } })
  const replay = ok(one.data)
  return (
    <Block
      title="How would the plan have done in a past series?"
      sub={
        replay && 'steps' in replay
          ? `${SUB} ${EVIDENCE[replay.evidence]}. Counted from earlier series only.`
          : SUB
      }
    >
      {index.isPending && loading}
      {index.data && !matches && <FailedNote res={index.data} />}
      {matches && list.length === 0 && <Note>No series with a recorded veto to replay.</Note>}
      {list.length > 0 && <Picker matches={list} value={series} onPick={setPicked} />}
      {series && one.isPending && <div className="mt-4">{loading}</div>}
      {replay && 'steps' in replay && <Steps r={replay} />}
    </Block>
  )
}
