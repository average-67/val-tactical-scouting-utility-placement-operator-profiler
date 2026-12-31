import { keepPreviousData } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type GameRef, type HistorySeries, useHistory } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { FailedNote } from '@/components/errors/failed-note'
import { ClearAll } from '@/components/filters/filter-panel-parts'
import { Select } from '@/components/filters/select'
import { Block, Note } from '@/components/shared/layout/block'
import { useTop } from '@/components/shared/layout/use-top'
import { ALL_GAMES } from '@/lib/nav/window'
import { useLinks } from '@/hooks/address/use-links'
import { usePageSearch, useTeamList } from '@/hooks/data/use-teams'
import type { PageSearch } from '@/lib/nav/page-search'
import { errorOf, ok } from '@/lib/query/api'
import {
  type HistoryOptions,
  historyOptions,
  onlyGames,
  seriesRecord,
} from '@/lib/text/history-text'
import { shareText } from '@/lib/stats/shapes'
import { capitalise, mapTitle } from '@/lib/text/format'
import { Skeleton } from '@/components/ui/skeleton'
import { MatchRow } from './match-row'
import { MeetingCard } from './meeting-card'

type Cut = Pick<PageSearch, 'matchVs' | 'matchMap' | 'matchAgent'>
const NO_CUT: Cut = { matchVs: undefined, matchMap: undefined, matchAgent: undefined }
const KEEP = { query: { placeholderData: keepPreviousData } }
const LATEST = 6

type HistoryListProps = {
  team: string
  window?: string
  opponent?: string
  title: string
  map?: string
  games?: GameRef[]
  record?: boolean
}

type EmptyLine = { filtered: boolean; team: string; opponent?: string; ever: boolean }

const emptyLine = ({ filtered, team, opponent, ever }: EmptyLine) => {
  if (filtered) return 'No series match this filter in this window.'
  if (!opponent) return 'No series in this window.'
  return ever
    ? `${team} and ${opponent} have not met.`
    : `No series against ${opponent} in this window.`
}

const cutOf = ({ matchVs, matchMap, matchAgent }: Cut, options?: HistoryOptions): Cut => {
  const known = (v?: string, list?: { value: string }[]) =>
    !list || list.some((x) => x.value === v) ? v : undefined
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

type Asked = Pick<HistoryListProps, 'team' | 'window' | 'opponent' | 'map' | 'games'>

function useListed({ team, window, opponent, map, games }: Asked) {
  const search = usePageSearch()
  const { name } = useTeamList()
  const base = { window, opponent, map }
  const all = useHistory(team, base, KEEP)
  const listed = (found: HistorySeries[]) => (games ? onlyGames(found, games) : found)
  const known = ok(all.data)?.matches
  const options = historyOptions(listed(known ?? []))
  const cut = cutOf(search, known && options)
  const dropped = known ? droppedOf(search, cut, name) : []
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
  const offered = {
    opponents: opponent ? [] : options.opponents,
    maps: map ? [] : options.maps,
    agents: options.agents,
  }
  return { q, matches: listed(ok(q.data)?.matches ?? []), cut, dropped, offered }
}

type HistoryStateProps = {
  pending: boolean
  res: ReturnType<typeof useListed>['q']['data']
  empty?: EmptyLine
}

function HistoryState({ pending, res, empty }: HistoryStateProps) {
  const h = ok(res)
  const err = errorOf(res)
  return (
    <>
      {pending && <Skeleton role="status" aria-label="Loading" className="late-in h-40" />}
      {err && <ErrorNotice code={err.code} params={err.params} />}
      {!h && !err && !pending && <FailedNote res={res} />}
      {h && empty && <Note>{emptyLine(empty)}</Note>}
    </>
  )
}

export function HistoryList({
  team,
  window,
  opponent,
  title,
  map,
  games,
  record = true,
}: HistoryListProps) {
  const { name } = useTeamList()
  const { q, matches, cut, dropped, offered } = useListed({ team, window, opponent, map, games })
  const won = seriesRecord(matches)
  const cuts = Object.values(cut).some(Boolean)
  const links = useLinks(team)
  const oneMap = !!(map || games || cut.matchMap || cut.matchAgent)
  const { rows, toggle } = useTop('matches', matches, LATEST)
  const filtered = cuts || Object.values(offered).some((choices) => choices.length > 1)
  const Card = opponent && !games ? MeetingCard : MatchRow
  const empty =
    matches.length === 0
      ? {
          filtered: cuts || !!map,
          team: name(team),
          opponent: opponent && name(opponent),
          ever: !window || window === ALL_GAMES,
        }
      : undefined
  return (
    <Block
      mark="crosshair"
      busy={q.isPlaceholderData}
      title={title}
      aside={record && won.total > 0 && `Won ${shareText(won, 'series')}`}
      lead="The latest six series first. Each one opens the whole match."
      sub="Counted from the recorded results. This is history, not a forecast."
      controls={filtered && <HistoryFilters cut={cut} options={offered} />}
    >
      {dropped.length > 0 && (
        <p className="mb-3 text-muted-foreground">
          No series with {dropped.join(' or ')} in this window, so that filter is off.
        </p>
      )}
      <HistoryState pending={q.isPending} res={q.data} empty={empty} />
      <ul className="grid gap-1.5 @lg:grid-cols-2 @[54rem]:grid-cols-3">
        {rows.map((s) => (
          <li key={s.key}>
            <Card s={s} go={links.match(s.key, oneMap ? s.games[0]?.map : undefined)} team={team} />
          </li>
        ))}
      </ul>
      {toggle}
    </Block>
  )
}

type HistoryFiltersProps = { cut: Cut; options: HistoryOptions }

function HistoryFilters({ cut, options }: HistoryFiltersProps) {
  const { name } = useTeamList()
  const navigate = useNavigate()
  const setCut = (next: Cut) =>
    void navigate({ to: '.', replace: true, search: (s) => ({ ...s, ...next }) })
  return (
    <>
      {options.opponents.length > 1 && (
        <Select
          label="Opponent"
          value={cut.matchVs ?? ''}
          options={options.opponents.map((o) => ({ ...o, label: name(o.value) }))}
          onChange={(v) => setCut({ matchVs: v || undefined })}
        />
      )}
      {options.maps.length > 1 && (
        <Select
          label="Map"
          value={cut.matchMap ?? ''}
          options={options.maps.map((m) => ({ ...m, label: mapTitle(m.value) }))}
          onChange={(v) => setCut({ matchMap: v || undefined })}
        />
      )}
      {options.agents.length > 1 && (
        <Select
          label="Agent"
          value={cut.matchAgent ?? ''}
          options={options.agents.map((a) => ({ ...a, label: capitalise(a.value) }))}
          onChange={(v) => setCut({ matchAgent: v || undefined })}
        />
      )}
      {Object.values(cut).some(Boolean) && <ClearAll onClear={() => setCut(NO_CUT)} />}
    </>
  )
}
