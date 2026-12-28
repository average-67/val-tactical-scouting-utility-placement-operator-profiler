import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { type HistorySeries, useHistory } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { DateText } from '@/components/shared/date-text'
import { Block } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { TeamBadge } from '@/components/teams/team-badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useTeamList } from '@/hooks/use-teams'
import { useTop } from '@/hooks/use-top'
import { ok } from '@/lib/query/api'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import type { Fought } from './fights-data'

const LATEST = 5

const byEvent = (matches: HistorySeries[]) => {
  const events = new Map<string, HistorySeries[]>()
  for (const s of matches) events.set(s.event, [...(events.get(s.event) ?? []), s])
  return [...events]
}

type RecentMatchesProps = { players: Fought[]; team: string; window?: string; map?: string }

export function RecentMatchesBlock({ players, team, window, map }: RecentMatchesProps) {
  const q = useHistory(team, { window, map })
  const played = (ok(q.data)?.matches ?? []).filter((s) => s.games.some((g) => g.players.length))
  const shown = useTop(played, LATEST)
  if (!played.length) return null
  return (
    <Block
      mark="pin"
      busy={q.isPlaceholderData}
      title="Recent matches"
      sub="The team's latest matches, newest first."
      lead="Click a match to see its maps with each player's kills / deaths / assists."
      className="mt-(--g)"
    >
      {byEvent(shown.rows).map(([event, matches]) => (
        <section key={event} className="mb-4 last:mb-0">
          <h3 className="rounded-sm bg-raised px-2 py-1.5 text-center text-label font-semibold">
            {event.replace(' - ', ' ')}
          </h3>
          <ul>
            {matches.map((s) => (
              <Match key={s.key} s={s} team={team} players={players} />
            ))}
          </ul>
        </section>
      ))}
      {shown.toggle}
    </Block>
  )
}

type SideProps = { slug: string; lost: boolean; first?: boolean }

function TeamSide({ slug, lost, first }: SideProps) {
  const { name, options } = useTeamList()
  return (
    <span
      className={cn(
        'flex min-w-0 items-center gap-2.5',
        first && 'flex-row-reverse',
        lost && 'opacity-50 grayscale',
      )}
    >
      <TeamBadge
        slug={slug}
        tag={options.find((t) => t.slug === slug)?.tag ?? slug.slice(0, 3)}
        className="size-8"
      />
      <span className="truncate font-medium">{name(slug)}</span>
    </span>
  )
}

type MatchProps = { s: HistorySeries; team: string; players: Fought[] }

function Match({ s, team, players }: MatchProps) {
  const [open, setOpen] = useState(false)
  const [own, other] = [s.score.count, s.score.total - s.score.count]
  return (
    <li className="border-b border-border last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="row-live grid w-full cursor-pointer grid-cols-[6rem_1fr_6rem] items-center gap-x-3 gap-y-1.5 rounded-sm px-2 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-sm:grid-cols-[1fr_auto]"
      >
        <span className="text-caption text-muted-foreground">
          <DateText date={s.date} />
        </span>
        <span className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 max-sm:order-last max-sm:col-span-2">
          <TeamSide slug={team} lost={s.won === false} first />
          <span className="text-section font-bold tabular-nums">
            <span className={cn(s.won === false && 'text-faint')}>{own}</span>
            <span className="px-1.5 text-faint">:</span>
            <span className={cn(s.won && 'text-faint')}>{other}</span>
          </span>
          <TeamSide slug={s.opponent} lost={s.won === true} />
        </span>
        <span className="flex items-center justify-end gap-1.5 text-label text-muted-foreground">
          {s.games.length} {s.games.length === 1 ? 'map' : 'maps'}
          <ChevronDown
            aria-hidden
            className={cn('size-4 transition-transform', open && 'rotate-180')}
          />
        </span>
      </button>
      {open && <MatchMaps s={s} players={players} />}
    </li>
  )
}

type MatchMapsProps = Pick<MatchProps, 's' | 'players'>

function MatchMaps({ s, players }: MatchMapsProps) {
  const lineup = players.filter((p) =>
    s.games.some((g) => g.players.some((x) => x.name === p.name)),
  )
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label="Maps of the match"
      className="soft-in mb-3 overflow-x-auto rounded-md bg-raised px-3 py-1 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Table className="min-w-[760px]">
        <TableHeader>
          <TableRow>
            <TableHead>Map</TableHead>
            {lineup.map((p) => (
              <TableHead key={p.name} className="text-center">
                {p.name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {s.games.map((m) => (
            <TableRow key={`${m.game_number}-${m.map}`} className="last:border-b-0">
              <TableCell className="py-2">
                <span className="flex items-center gap-2.5">
                  <MapImage map={m.map} width={64} height={28} />
                  <span className="w-18 font-medium">{mapTitle(m.map)}</span>
                  <span
                    className={cn(
                      'min-w-14 rounded-xs px-2 py-1 text-center leading-none font-semibold tabular-nums',
                      m.won === null ? 'bg-secondary' : m.won ? 'bg-positive/25' : 'bg-negative/25',
                    )}
                  >
                    {m.won !== null && <span className="sr-only">{m.won ? 'Won ' : 'Lost '}</span>}
                    {m.score.count}:{m.score.total - m.score.count}
                  </span>
                </span>
              </TableCell>
              {lineup.map((p) => {
                const mine = m.players.find((x) => x.name === p.name)
                return (
                  <TableCell key={p.name} className="py-2 text-center">
                    {mine ? (
                      <span className="flex items-center justify-center gap-2 tabular-nums">
                        {mine.agent && <AgentIcon name={mine.agent} size={24} />}
                        <span className="min-w-[10ch] text-left whitespace-nowrap">
                          {mine.kills} / {mine.deaths} / {mine.assists}
                        </span>
                      </span>
                    ) : (
                      <span className="text-faint">—</span>
                    )}
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
