import { useId, useState } from 'react'
import { useHistory } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Select } from '@/components/filters/filter-panel'
import { Block } from '@/components/shared/layout'
import { useTeamList } from '@/hooks/use-teams'
import { errorOf, ok } from '@/lib/query/api'
import { byEvent, historyOptions } from '@/lib/text/history-text'
import { capitalise, mapTitle } from '@/lib/text/format'
import { SeriesRow } from './series-row'

type Cut = { opponent: string; map: string; agent: string }
const NO_CUT: Cut = { opponent: '', map: '', agent: '' }
const LIMIT = 5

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
  const [more, setMore] = useState(false)
  const matches = h?.matches ?? []
  const shown = more ? matches : matches.slice(0, LIMIT)
  const lost = h ? h.series_record.n - h.series_record.x : 0
  const cuts = [cut.opponent, cut.map, cut.agent].some(Boolean)
  return (
    <Block
      fresh
      title={title}
      aside={
        h &&
        h.matches.length > 0 && (
          <span className="font-label text-caption text-faint">
            {h.series_record.x}–{lost}
          </span>
        )
      }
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
          <div className="mt-3 space-y-3">
            {byEvent(shown).map(([event, rows]) => (
              <section key={event} className="overflow-hidden rounded-md border border-border">
                <h3 className="bg-raised px-3 py-2 text-center text-label font-medium">{event}</h3>
                <ul>
                  {rows.map((s) => (
                    <SeriesRow key={s.key} s={s} team={team} id={`${id}-${s.key}`} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
          {matches.length > LIMIT && (
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() => setMore(!more)}
                className="text-label text-accent-text hover:underline max-md:min-h-11 max-md:px-3"
              >
                {more ? 'Show fewer' : `Show all matches (${matches.length})`}
              </button>
            </div>
          )}
        </>
      )}
    </Block>
  )
}
