import { useState } from 'react'
import { type GameRef, type HistorySeries, useHistory } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Select } from '@/components/filters/filter-panel'
import { Block } from '@/components/shared/layout'
import { useTeamList } from '@/hooks/use-teams'
import { errorOf, ok } from '@/lib/query/api'
import { byEvent, historyOptions, onlyGames, seriesRecord } from '@/lib/text/history-text'
import { capitalise, mapTitle } from '@/lib/text/format'
import { SeriesRow } from './series-row'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

type Cut = { opponent: string; map: string; agent: string }
const NO_CUT: Cut = { opponent: '', map: '', agent: '' }
const LIMIT = 5

type HistoryListProps = {
  team: string
  window?: string
  opponent?: string
  title: string
  map?: string
  games?: GameRef[]
  bothSides?: boolean
  filters?: boolean
}

export function HistoryList(props: HistoryListProps) {
  return <FilteredHistory key={JSON.stringify(props)} {...props} />
}

function FilteredHistory({
  team,
  window,
  opponent,
  title,
  map,
  games,
  bothSides,
  filters = true,
}: HistoryListProps) {
  const [cut, setCut] = useState<Cut>(NO_CUT)
  const base = { window, opponent, map }
  const all = useHistory(team, base)
  const q = useHistory(team, {
    ...base,
    opponent: opponent ?? (cut.opponent || undefined),
    map: cut.map || map || undefined,
    agent: cut.agent || undefined,
  })
  const listed = (found: HistorySeries[]) => (games ? onlyGames(found, games) : found)
  const options = historyOptions(listed(ok(all.data)?.matches ?? []))
  const h = ok(q.data)
  const matches = listed(h?.matches ?? [])
  const won = seriesRecord(matches)
  const err = errorOf(q.data)
  const cuts = [cut.opponent, cut.map, cut.agent].some(Boolean)
  return (
    <Block
      className="mt-(--g)"
      title={title}
      aside={
        won.total > 0 && (
          <span className="font-label text-caption text-faint">
            Won {won.count} of {won.total} series{bothSides && ', both sides'}
          </span>
        )
      }
      sub="Counted from the recorded results, newest series first. This is history, not a forecast."
    >
      {filters && (
        <HistoryFilters
          cut={cut}
          setCut={setCut}
          fixedMap={!!map}
          options={opponent ? { ...options, opponents: [] } : options}
        />
      )}
      {q.isPending && <Skeleton role="status" aria-label="Loading" className="late-in mt-3 h-40" />}
      {err && <ErrorNotice code={err.code} params={err.params} />}
      {h && matches.length === 0 && (
        <p className="mt-3 text-muted-foreground">
          {cuts || opponent
            ? 'No series match this filter in this window.'
            : 'No series in this window.'}
        </p>
      )}
      {matches.length > 0 && <SeriesGroups matches={matches} team={team} />}
    </Block>
  )
}

type Options = ReturnType<typeof historyOptions>

type HistoryFiltersProps = {
  cut: Cut
  setCut: (cut: Cut) => void
  options: Options
  fixedMap?: boolean
}

function HistoryFilters({ cut, setCut, options, fixedMap }: HistoryFiltersProps) {
  const { name } = useTeamList()
  const cuts = [cut.opponent, cut.map, cut.agent].some(Boolean)
  return (
    <div className="flex flex-wrap items-center gap-2">
      {options.opponents.length > 1 && (
        <Select
          label="Opponent"
          any="Any opponent"
          value={cut.opponent}
          options={options.opponents.map((o) => ({ value: o, label: name(o) }))}
          onChange={(v) => setCut({ ...cut, opponent: v })}
        />
      )}
      {!fixedMap && (
        <Select
          label="Map"
          any="Any map"
          value={cut.map}
          options={options.maps.map((m) => ({ value: m, label: mapTitle(m) }))}
          onChange={(v) => setCut({ ...cut, map: v })}
        />
      )}
      <Select
        label="Agent"
        any="Any agent"
        value={cut.agent}
        options={options.agents.map((a) => ({ value: a, label: capitalise(a) }))}
        onChange={(v) => setCut({ ...cut, agent: v })}
      />
      {cuts && (
        <Button
          onClick={() => setCut(NO_CUT)}
          variant="link"
          className="text-label max-md:min-h-11 max-md:px-2"
        >
          Clear
        </Button>
      )}
    </div>
  )
}

type SeriesGroupsProps = { matches: HistorySeries[]; team: string }

function SeriesGroups({ matches, team }: SeriesGroupsProps) {
  const [more, setMore] = useState(false)
  const shown = more ? matches : matches.slice(0, LIMIT)
  return (
    <>
      <div className="mt-3 space-y-3">
        {byEvent(shown).map(([event, rows]) => (
          <section key={event} className="overflow-hidden rounded-md">
            <h3 className="bg-raised px-3 py-4 text-center text-lg font-medium">{event}</h3>
            <ul>
              {rows.map((s) => (
                <SeriesRow key={s.key} s={s} team={team} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {matches.length > LIMIT && (
        <div className="mt-4 flex justify-center">
          <Button
            onClick={() => setMore(!more)}
            variant="secondary"
            className="min-h-11 px-8 text-label font-medium"
          >
            {more ? 'Show fewer' : `Show all matches (${matches.length})`}
          </Button>
        </div>
      )}
    </>
  )
}
