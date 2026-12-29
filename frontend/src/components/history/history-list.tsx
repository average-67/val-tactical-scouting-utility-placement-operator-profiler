import { keepPreviousData } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type GameRef, type HistorySeries, useHistory } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Select } from '@/components/filters/filter-panel'
import { Block } from '@/components/shared/layout'
import { useLinks } from '@/hooks/use-links'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'
import type { PageSearch } from '@/lib/nav/page-search'
import { errorOf, ok } from '@/lib/query/api'
import {
  type HistoryOptions,
  historyOptions,
  onlyGames,
  seriesRecord,
} from '@/lib/text/history-text'
import { capitalise, mapTitle } from '@/lib/text/format'
import { SeriesCards } from './series-cards'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

type Cut = Pick<PageSearch, 'matchVs' | 'matchMap' | 'matchAgent'>
const NO_CUT: Cut = { matchVs: undefined, matchMap: undefined, matchAgent: undefined }
const KEEP = { query: { placeholderData: keepPreviousData } }

type HistoryListProps = {
  team: string
  window?: string
  opponent?: string
  title: string
  map?: string
  games?: GameRef[]
  record?: boolean
  filters?: boolean
}

const cutOf = ({ matchVs, matchMap, matchAgent }: Cut, options?: HistoryOptions): Cut => {
  const known = (v?: string, list?: string[]) => (!list || (v && list.includes(v)) ? v : undefined)
  return {
    matchVs: known(matchVs, options?.opponents),
    matchMap: known(matchMap, options?.maps),
    matchAgent: known(matchAgent, options?.agents),
  }
}

const droppedOf = (asked: Cut, cut: Cut, name: (slug: string) => string) =>
  [
    asked.matchVs && !cut.matchVs && name(asked.matchVs),
    asked.matchMap && !cut.matchMap && mapTitle(asked.matchMap),
    asked.matchAgent && !cut.matchAgent && capitalise(asked.matchAgent),
  ].filter(Boolean)

export function HistoryList({
  team,
  window,
  opponent,
  title,
  map,
  games,
  record = true,
  filters = true,
}: HistoryListProps) {
  const search = usePageSearch()
  const { name } = useTeamList()
  const base = { window, opponent, map }
  const all = useHistory(team, base, KEEP)
  const listed = (found: HistorySeries[]) => (games ? onlyGames(found, games) : found)
  const known = ok(all.data)?.matches
  const options = historyOptions(listed(known ?? []))
  const cut = filters ? cutOf(search, known && options) : NO_CUT
  const dropped = filters && known ? droppedOf(search, cut, name) : []
  const q = useHistory(
    team,
    {
      ...base,
      opponent: opponent ?? cut.matchVs,
      map: cut.matchMap ?? map,
      agent: cut.matchAgent,
    },
    KEEP,
  )
  const h = ok(q.data)
  const matches = listed(h?.matches ?? [])
  const won = seriesRecord(matches)
  const err = errorOf(q.data)
  const cuts = Object.values(cut).some(Boolean)
  const links = useLinks(team)
  const oneMap = !!(map || games || cut.matchMap || cut.matchAgent)
  return (
    <Block
      className="mt-(--g)"
      mark="crosshair"
      busy={q.isPlaceholderData}
      title={title}
      aside={
        record &&
        won.total > 0 && (
          <span className="xn ml-auto">
            Won {won.count} of {won.total} series
          </span>
        )
      }
      lead="The latest five series first. Open one to see the whole match."
      sub="Counted from the recorded results. This is history, not a forecast."
      controls={
        filters && (
          <HistoryFilters
            cut={cut}
            fixedMap={!!map}
            options={opponent ? { ...options, opponents: [] } : options}
          />
        )
      }
    >
      {dropped.length > 0 && (
        <p className="mb-3 text-muted-foreground">
          No series with {dropped.join(' or ')} in this window, so that filter is off.
        </p>
      )}
      {q.isPending && <Skeleton role="status" aria-label="Loading" className="late-in h-40" />}
      {err && <ErrorNotice code={err.code} params={err.params} />}
      {h && matches.length === 0 && (
        <p className="text-muted-foreground">
          {cuts || opponent
            ? 'No series match this filter in this window.'
            : 'No series in this window.'}
        </p>
      )}
      {matches.length > 0 && (
        <SeriesCards
          matches={matches}
          linkOf={(s) => links.match(s.key, oneMap ? s.games[0]?.map : undefined)}
        />
      )}
    </Block>
  )
}

type HistoryFiltersProps = { cut: Cut; options: HistoryOptions; fixedMap?: boolean }

function HistoryFilters({ cut, options, fixedMap }: HistoryFiltersProps) {
  const { name } = useTeamList()
  const navigate = useNavigate()
  const setCut = (next: Cut) =>
    void navigate({ to: '.', replace: true, search: (s) => ({ ...s, ...next }) })
  return (
    <div className="flex flex-wrap items-center gap-2">
      {options.opponents.length > 1 && (
        <Select
          label="Opponent"
          any="Any opponent"
          value={cut.matchVs ?? ''}
          options={options.opponents.map((o) => ({ value: o, label: name(o) }))}
          onChange={(v) => setCut({ matchVs: v || undefined })}
        />
      )}
      {!fixedMap && (
        <Select
          label="Map"
          any="Any map"
          value={cut.matchMap ?? ''}
          options={options.maps.map((m) => ({ value: m, label: mapTitle(m) }))}
          onChange={(v) => setCut({ matchMap: v || undefined })}
        />
      )}
      <Select
        label="Agent"
        any="Any agent"
        value={cut.matchAgent ?? ''}
        options={options.agents.map((a) => ({ value: a, label: capitalise(a) }))}
        onChange={(v) => setCut({ matchAgent: v || undefined })}
      />
      {Object.values(cut).some(Boolean) && (
        <Button
          onClick={() => setCut(NO_CUT)}
          variant="outline"
          className="min-h-8 px-3 text-label max-md:min-h-11"
        >
          Clear
        </Button>
      )}
    </div>
  )
}
