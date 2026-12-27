import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { type GameRef, type HistorySeries, useHistory } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Select } from '@/components/filters/filter-panel'
import { Block } from '@/components/shared/layout'
import { useTeamList } from '@/hooks/use-teams'
import { errorOf, ok } from '@/lib/query/api'
import { historyOptions, onlyGames, seriesRecord } from '@/lib/text/history-text'
import { capitalise, mapTitle } from '@/lib/text/format'
import { SeriesCards } from './series-cards'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

type Cut = { opponent: string; map: string; agent: string }
const NO_CUT: Cut = { opponent: '', map: '', agent: '' }
const KEEP = { query: { placeholderData: keepPreviousData } }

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
  return <FilteredHistory key={`${props.team} ${props.opponent}`} {...props} />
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
  const scope = JSON.stringify([window, map, games])
  const [picked, setPicked] = useState({ scope, cut: NO_CUT })
  const cut = picked.scope === scope ? picked.cut : NO_CUT
  const base = { window, opponent, map }
  const all = useHistory(team, base, KEEP)
  const q = useHistory(
    team,
    {
      ...base,
      opponent: opponent ?? (cut.opponent || undefined),
      map: cut.map || map || undefined,
      agent: cut.agent || undefined,
    },
    KEEP,
  )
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
      mark="crosshair"
      busy={q.isPlaceholderData}
      title={title}
      aside={
        won.total > 0 && (
          <span className="font-label text-caption text-faint">
            Won {won.count} of {won.total} series{bothSides && ', both sides'}
          </span>
        )
      }
      lead="The latest five series. The filters reach older ones."
      sub="Counted from the recorded results. This is history, not a forecast."
    >
      {filters && (
        <HistoryFilters
          cut={cut}
          setCut={(next) => setPicked({ scope, cut: next })}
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
      {matches.length > 0 && <SeriesCards matches={matches} team={team} />}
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
