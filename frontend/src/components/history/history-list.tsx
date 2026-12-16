import { useId, useState } from 'react'
import { useHistory } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Select } from '@/components/filters/filter-panel'
import { Hint } from '@/components/shared/hint'
import { Block } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import { useTeamList } from '@/hooks/use-teams'
import { useTop } from '@/hooks/use-top'
import { errorOf, ok } from '@/lib/query/api'
import { historyOptions } from '@/lib/text/history-text'
import { capitalise, mapTitle } from '@/lib/text/format'
import { SeriesRow } from './series-row'

type Cut = { opponent: string; map: string; agent: string }
const NO_CUT: Cut = { opponent: '', map: '', agent: '' }

export function HistoryList({
  team,
  window,
  opponent,
  title,
}: {
  team: string
  window?: string
  opponent?: string
  title: string
}) {
  const [cut, setCut] = useState<Cut>(NO_CUT)
  const id = useId()
  const { name } = useTeamList()
  const base = { window, opponent }
  const all = useHistory(team, base)
  const q = useHistory(team, {
    ...base,
    opponent: opponent ?? (cut.opponent || undefined),
    map: cut.map || undefined,
    agent: cut.agent || undefined,
  })
  const options = historyOptions(ok(all.data)?.matches ?? [])
  const h = ok(q.data)
  const err = errorOf(q.data)
  const top = useTop(h?.matches ?? [], 10)
  const cuts = [cut.opponent, cut.map, cut.agent].some(Boolean)
  return (
    <Block
      title={title}
      sub="Counted from the recorded results, newest series first. This is history, not a forecast."
    >
      <div className="flex flex-wrap items-center gap-2">
        {!opponent && options.opponents.length > 1 && (
          <Select
            label="Opponent"
            value={cut.opponent}
            options={options.opponents.map((o) => ({ value: o, label: name(o) }))}
            onChange={(v) => setCut({ ...cut, opponent: v })}
          />
        )}
        <Select
          label="Map"
          value={cut.map}
          options={options.maps.map((m) => ({ value: m, label: mapTitle(m) }))}
          onChange={(v) => setCut({ ...cut, map: v })}
        />
        <Select
          label="Agent"
          value={cut.agent}
          options={options.agents.map((a) => ({ value: a, label: capitalise(a) }))}
          onChange={(v) => setCut({ ...cut, agent: v })}
        />
        {cuts && (
          <button
            type="button"
            onClick={() => setCut(NO_CUT)}
            className="text-label text-accent-text hover:underline max-md:min-h-11 max-md:px-2"
          >
            Clear
          </button>
        )}
      </div>
      {q.isPending && (
        <div
          role="status"
          aria-label="Loading"
          className="late-in mt-3 h-40 animate-pulse rounded-lg bg-track"
        />
      )}
      {err && <ErrorNotice code={err.code} params={err.params} />}
      {h && h.matches.length === 0 && (
        <p className="mt-3 text-muted-foreground">
          {cuts || opponent
            ? 'No series match this filter in this window.'
            : 'No series in this window.'}
        </p>
      )}
      {h && h.matches.length > 0 && (
        <>
          <p className="mt-3">
            <Hint tip="Series won and maps won in the rows below">
              <span>
                Won <RateText rate={h.series_record} />, <RateText rate={h.record} />
              </span>
            </Hint>
          </p>
          <ul className="mt-1">
            {top.rows.map((s) => (
              <SeriesRow
                key={s.key}
                s={s}
                team={team}
                id={`${id}-${s.key}`}
                showOpponent={!opponent}
              />
            ))}
          </ul>
          {top.toggle}
        </>
      )}
    </Block>
  )
}
