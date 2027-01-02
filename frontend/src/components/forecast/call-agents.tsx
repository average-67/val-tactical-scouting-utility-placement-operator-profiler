import type { HistorySeries, ReplayMap, ReplayOut } from '@/api/generated'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { MapName, PlayerName } from '@/components/shared/layout/names'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useCalls } from '@/hooks/data/use-calls'
import { useLinks } from '@/hooks/address/use-links'
import { type AgentTurn, agentTurns, lastTime, playedBefore } from '@/lib/forecast/agent-turns'
import { APP } from '@/lib/game/app'
import { splash } from '@/lib/game/head-art'
import { AGENTS } from '@/lib/game/val-assets'
import { teamTarget } from '@/lib/nav/nav'
import { agentKey, capitalise, mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { CallBar, StepMarks } from './call-bar'
import { Flagged } from '@/components/shared/pictures/player-flag'
import { Mark, Outcome } from './outcome'
import { SeriesEnd } from './series-end'

const PLACE = ['', '2nd', '3rd']

const art = (agent: string) => <AgentIcon name={agent} size={48} className="rounded-md" />

type SlotsProps = { turn: AgentTurn; shown?: string }

const Slots = ({ turn, shown }: SlotsProps) => (
  <ol aria-label="Their five" className="grid grid-cols-5 gap-1 @md:gap-2">
    {turn.map.agents.map(({ player, played }) => {
      const now = player === turn.player
      const agent = now ? shown : turn.before.find((a) => a.player === player) && played
      return (
        <li
          key={player}
          aria-current={now || undefined}
          className="grid grid-cols-[minmax(0,1fr)] justify-items-center gap-1.5 rounded-lg border border-border bg-card/85 px-1 py-2 text-center aria-current:border-brand aria-current:ring-[0.125rem] aria-current:ring-brand"
        >
          {agent ? (
            <AgentIcon name={agent} player={player} size={40} />
          ) : (
            <Flagged player={player} size={40}>
              <span className="grid size-10 place-items-center rounded-full bg-secondary text-section font-bold text-muted-foreground">
                {now ? '?' : ''}
              </span>
            </Flagged>
          )}
          <span className={cn('w-full truncate text-label', now && 'font-semibold')}>{player}</span>
        </li>
      )
    })}
  </ol>
)

type AgentGridProps = {
  agents: string[]
  gone: string[]
  chosen?: string
  onPick: (agent: string) => void
}

const AgentGrid = ({ agents, gone, chosen, onPick }: AgentGridProps) => (
  <ul
    aria-label="Agents"
    className="grid grow grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] content-start gap-2"
  >
    {agents.map((agent) => (
      <li key={agent}>
        <button
          type="button"
          disabled={gone.includes(agent)}
          aria-label={capitalise(agent)}
          aria-pressed={chosen === agent}
          onClick={() => onPick(agent)}
          className="press grid w-full justify-items-center gap-1 rounded-lg p-1.5 hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-30 disabled:grayscale aria-pressed:bg-accent-tint"
        >
          <AgentIcon name={agent} size={48} className="rounded-md" />
          <span className="text-caption">{capitalise(agent)}</span>
        </button>
      </li>
    ))}
  </ul>
)

type ScoreProps = { agents: ReplayMap['agents'] }

const Score = ({ agents }: ScoreProps) => {
  const called = agents.filter((a) => a.shown.length > 0)
  return (
    called.length > 0 &&
    `${APP.name} had ${called.filter((a) => a.hit).length}/${called.length} agents right`
  )
}

type AgentCallsProps = { maps: ReplayMap[]; calls?: Record<string, string | undefined> }

export const AgentCalls = ({ maps, calls = {} }: AgentCallsProps) => (
  <ol className="grid h-full auto-rows-fr gap-3">
    {maps.map((m, i) => (
      <li
        key={`${m.game_number} ${m.map}`}
        className="relative isolate grid content-between gap-3 overflow-hidden rounded-lg bg-black p-3 text-white [--negative:var(--color-white)] [--positive:var(--color-white)]"
      >
        <img
          src={splash(m.map)}
          alt=""
          loading="lazy"
          className="absolute inset-0 -z-20 size-full object-cover"
        />
        <span className="absolute inset-0 -z-10 bg-black/65" />
        <p className="flex items-baseline justify-between gap-3">
          <strong className="font-heading text-kpi-sm">
            <MapName map={m.map} />
          </strong>
          <span className="text-right text-label">
            {m.last && <span className="block">Last time here: {lastTime(m.last)}</span>}
            <Score agents={m.agents} />
          </span>
        </p>
        <ul className="grid grid-cols-2 gap-3 @md:grid-cols-5">
          {m.agents.map((a) => {
            const you = calls[`${i} ${a.player}`]
            return (
              <li key={a.player} className="flex min-w-0 items-start gap-2">
                <AgentIcon name={a.played} player={a.player} size={40} />
                <span className="min-w-0 text-caption">
                  <span className="block truncate text-label font-semibold">
                    <PlayerName name={a.player} map={m.map} />
                  </span>
                  <span className="flex items-center gap-1">
                    <Mark right={a.hit} /> {a.hit ? 'Called' : a.shown.length ? 'Ours' : 'No call'}
                    {!a.hit && a.shown.length > 0 && <AgentIcon name={a.shown[0]} size={20} />}
                  </span>
                  {you && (
                    <span className="flex items-center gap-1">
                      <Mark right={you === agentKey(a.played)} /> You{' '}
                      <AgentIcon name={you} size={20} />
                    </span>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      </li>
    ))}
  </ol>
)

type CallAgentsProps = {
  replay: ReplayOut
  series: HistorySeries
  matches: HistorySeries[]
  team: string
  vs?: string
}

export function CallAgents({ replay, series, matches, team, vs }: CallAgentsProps) {
  const { row } = useAccuracyRows()
  const links = useLinks()
  const turns = agentTurns(replay)
  const { turn, ...calls } = useCalls(turns, `${team}|agents ${series.key}`)
  const { said, chosen, choose } = calls
  const agents = [...new Set([...AGENTS, ...turns.flatMap((t) => [...t.taken, ...t.list])])].sort()
  const why = (t: AgentTurn) => {
    const [took] = t.taken
    const at = t.list.indexOf(took)
    const past = playedBefore(matches, series.key, t)
    return [
      at > 0 && `It was our ${PLACE[at]} name.`,
      at !== 0 && t.map.last && `Their last time here: ${lastTime(t.map.last)}.`,
      past &&
        `${t.player} had played ${capitalise(took)} on ${past.count}/${past.total} earlier maps here.`,
    ]
      .filter(Boolean)
      .join(' ')
  }
  return (
    <div className="flex h-full flex-col gap-4">
      <StepMarks calls={calls} />
      {turn ? (
        <div className="stage relative isolate flex min-h-116 grow flex-col gap-4 overflow-clip rounded-lg border border-border p-4 @3xl:p-6">
          <img
            key={turn.map.map}
            src={splash(turn.map.map)}
            alt=""
            className="stage-in absolute inset-0 -z-20 size-full object-cover opacity-25 [mask-image:linear-gradient(black,transparent)]"
          />
          <h3 aria-live="polite" className="text-kpi font-bold">
            Who does {turn.player} play on {mapTitle(turn.map.map)}?
          </h3>
          <Slots turn={turn} shown={said ? turn.taken[0] : chosen} />
          {said ? (
            <Outcome
              title={`${turn.player} played`}
              taken={capitalise(turn.taken[0])}
              said={[
                {
                  who: 'You said',
                  name: capitalise(said.name),
                  art: art(said.name),
                  right: said.you,
                },
                {
                  who: `${APP.name} said`,
                  name: capitalise(turn.list[0]),
                  art: art(turn.list[0]),
                  right: said.us,
                },
              ]}
              why={why(turn)}
            >
              <p className="flex items-center gap-2 text-label text-muted-foreground">
                How often our calls are right
                <HoldsUp row={row('next_agent')} unit="agents" />
              </p>
            </Outcome>
          ) : (
            <AgentGrid
              agents={agents}
              gone={turn.before.map((a) => agentKey(a.played))}
              chosen={chosen}
              onPick={(agent) => (chosen === agent ? calls.call(agent) : choose(agent))}
            />
          )}
          <CallBar calls={calls} ask="Choose an agent" name={chosen && capitalise(chosen)} />
        </div>
      ) : (
        <SeriesEnd
          to={teamTarget(team, 'players', { vs })}
          plan="See their agents"
          match={links.match(series.key)}
          again={calls.again}
          called={calls.calls.some(Boolean)}
        >
          <AgentCalls
            maps={replay.maps ?? []}
            calls={Object.fromEntries(turns.map((t, i) => [t.id, calls.calls[i]?.name]))}
          />
        </SeriesEnd>
      )}
    </div>
  )
}
