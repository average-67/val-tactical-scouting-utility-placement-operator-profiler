import { useState } from 'react'
import { useHistory, useReplay, VetoWho } from '@/api/generated'
import type { HistorySeries, ReplayOut, ReplayStep } from '@/api/generated'
import { Block, Note } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { useTeamList } from '@/hooks/use-teams'
import { useTop } from '@/hooks/use-top'
import { ok } from '@/lib/query/api'
import { stepLabel } from '@/lib/stats/veto'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { FailedNote } from '@/components/errors/failed-note'
import { Skeleton } from '@/components/ui/skeleton'

const SUB =
  'What the order above would have said before a series, from the games until then, next to the maps they played.'

const loading = <Skeleton role="status" className="h-24" aria-label="Loading" />

type PickerProps = {
  matches: HistorySeries[]
  value?: string
  onPick: (key: string) => void
}

function Picker({ matches, value, onPick }: PickerProps) {
  const { name } = useTeamList()
  const top = useTop(matches, 5)
  return (
    <>
      <ul className="flex flex-wrap gap-2">
        {top.rows.map((m) => (
          <li key={m.key}>
            <button
              type="button"
              aria-pressed={value === m.key}
              onClick={() => onPick(m.key)}
              className={cn(
                'flex min-h-9 items-center gap-3 press rounded-md bg-raised px-3 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
                value === m.key && 'bg-accent-tint',
              )}
            >
              <span className="min-w-0 truncate">
                {m.date} vs {name(m.opponent)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {top.toggle}
    </>
  )
}

type StepProps = { s: ReplayStep; label: string }

function Step({ s, label }: StepProps) {
  const missed = s.hit === false
  return (
    <li className="grid grid-cols-[7rem_1fr_auto] items-start gap-3 py-2">
      <span className="text-label text-muted-foreground">{label}</span>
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
          It was {s.played.map(mapTitle).join(', ')}
        </span>
      </span>
      <span className="text-right">
        <span className={cn('block font-medium', missed && 'text-muted-foreground')}>
          {s.hit === null ? 'No call' : s.hit ? 'Right' : 'Wrong'}
        </span>
      </span>
    </li>
  )
}

type StepsProps = { r: ReplayOut; team: string }

function Steps({ r, team }: StepsProps) {
  const { name } = useTeamList()
  return (
    <div className="mt-4">
      <p className="font-medium">
        {r.hit.total === 0
          ? `The plan named no map before the series against ${name(r.opponent)}.`
          : `The plan would have named ${r.hit.count} of ${r.hit.total} maps right against ${name(r.opponent)}.`}
      </p>
      <ol data-testid="replay-steps" className="mt-2 divide-y divide-border">
        {r.steps.map((s) => (
          <Step
            key={s.step}
            s={s}
            label={stepLabel(s.kind, name(s.who === VetoWho.team ? team : r.opponent))}
          />
        ))}
      </ol>
    </div>
  )
}

type ReplayProps = { team: string; window?: string }

export function Replay({ team, window }: ReplayProps) {
  const [picked, setPicked] = useState<string>()
  const index = useHistory(team, { window })
  const matches = ok(index.data)
  const list = matches?.matches.filter((m) => m.replay) ?? []
  const series = (list.find((m) => m.key === picked) ?? list[0])?.key
  const one = useReplay(team, series ?? '', { query: { enabled: !!series } })
  const replay = ok(one.data)
  return (
    <Block mark="pin" title="Would this order have been right before?" sub={SUB}>
      {index.isPending && loading}
      {index.data && !matches && <FailedNote res={index.data} />}
      {matches && list.length === 0 && <Note>No series with a recorded veto to replay.</Note>}
      {list.length > 0 && <Picker matches={list} value={series} onPick={setPicked} />}
      {series && one.isPending && <div className="mt-4">{loading}</div>}
      {series && !replay && !one.isPending && (
        <div className="mt-4">
          <FailedNote res={one.data} />
        </div>
      )}
      {replay && 'steps' in replay && <Steps r={replay} team={team} />}
    </Block>
  )
}
