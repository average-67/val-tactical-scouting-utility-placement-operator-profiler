import { type OneRoundOut, Side, StepWho } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { MapFloor, MapNames } from '@/components/map/map-floor'
import { MapPlayer } from '@/components/map/map-player'
import { at } from '@/components/map/replay'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { Glyph } from '@/components/shared/pictures/glyph'
import { AbilityIcon } from '@/components/shared/pictures/icons'
import { Note, SubHead } from '@/components/shared/layout/block'
import { TeamName } from '@/components/shared/layout/names'
import { Skeleton } from '@/components/ui/skeleton'
import { useRound } from '@/hooks/data/use-one-game'
import { abilityTitle } from '@/lib/map/layer'
import { capitalise, clock, SIDE_LABEL } from '@/lib/text/format'
import { tipOn } from '@/lib/app/tips/tips'
import { cn } from '@/lib/utils'
import type { MatchPartProps } from './part'
import { aliveAt, deathOf, eventsOf, type RoundEvent, sidesOf, SPIKE_WORD } from './round-facts'

const TEXT = { [Side.attacker]: 'text-side-1', [Side.defender]: 'text-side-2' }
const EDGE = { [Side.attacker]: 'border-side-1', [Side.defender]: 'border-side-2' }
const CAST_SECONDS = 6
const LATEST = 6

type NowProps = { one: OneRoundOut; t: number }

function Ground({ one, t }: NowProps) {
  const sides = sidesOf(one)
  const spike = one.spike.findLast((x) => x.t <= t)
  return (
    <>
      {one.casts
        .filter((c) => c.t <= t && t - c.t < CAST_SECONDS)
        .map((c) => (
          <span
            key={`${c.name}${c.ability}${c.t}${c.u}${c.v}`}
            {...tipOn(`${c.name}: ${abilityTitle(c.ability)}`)}
            className={cn(
              'absolute grid size-6 -translate-1/2 place-items-center rounded-sm border bg-background/80',
              EDGE[sides[c.who]],
            )}
            style={at(c)}
          >
            <AbilityIcon ability={c.ability} size={16} />
          </span>
        ))}
      {spike && (
        <span
          {...tipOn(
            `${spike.name ?? 'Somebody'} ${SPIKE_WORD[spike.act]} the spike at ${clock(spike.t)}`,
          )}
          className={cn(
            'absolute grid size-7 -translate-1/2 place-items-center rounded-full bg-background/80',
            TEXT[sides[spike.who]],
          )}
          style={at(spike)}
        >
          <Glyph name={spike.act === 'planted' ? 'spike' : 'scissors'} className="size-5" />
        </span>
      )}
    </>
  )
}

function Moment({ one, t, team, events }: NowProps & { team: string; events: RoundEvent[] }) {
  const sides = sidesOf(one)
  const latest = events.filter((e) => e.t <= t).slice(-LATEST)
  return (
    <div className="grid min-w-0 content-start gap-6 @lg:grid-cols-2 @3xl:grid-cols-1">
      <section>
        <SubHead>Still alive</SubHead>
        <ul className="grid gap-2">
          {Object.values(StepWho).map((who) => (
            <li key={who} className="grid grid-cols-[1fr_auto] items-baseline gap-3">
              <span className={cn('font-semibold', TEXT[sides[who]])}>
                <TeamName slug={who === StepWho.team ? team : one.opponent} />
                <span className="ml-2 text-label font-normal text-muted-foreground">
                  {SIDE_LABEL[sides[who]]}
                </span>
              </span>
              <span className="font-label text-lg font-bold tabular-nums">
                {aliveAt(one, who, t)}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <SubHead>Just happened</SubHead>
        <ol className="grid min-h-44 content-start gap-2">
          {latest.toReversed().map((e) => (
            <li key={e.key} className="flex items-center gap-2 text-label">
              <span className="w-10 shrink-0 text-muted-foreground tabular-nums">{clock(e.t)}</span>
              <Glyph name={e.mark} className={cn('size-4 shrink-0', TEXT[sides[e.who]])} />
              <span className="min-w-0 break-words">{e.text}</span>
            </li>
          ))}
          {latest.length === 0 && (
            <li className="text-label text-muted-foreground">Nothing yet.</li>
          )}
        </ol>
      </section>
    </div>
  )
}

type RoundMapProps = MatchPartProps & { number: number }

export function RoundMap({ s, game, team, number }: RoundMapProps) {
  const { pending, res, one } = useRound(team, s.key, game.game_number, number)
  if (pending) return <Skeleton role="status" aria-label="Loading" className="late-in h-120" />
  if (!one) return <FailedNote res={res} />
  if (one.paths.length === 0) return <Note>Where the players went is not in the data.</Note>
  const sides = sidesOf(one)
  const events = eventsOf(one)
  return (
    <MapPlayer
      key={`${one.key}${one.game_number}${one.number}`}
      label={`Round ${one.number}`}
      floor={
        <>
          <MapFloor map={one.map} />
          <MapNames map={one.map} />
        </>
      }
      length={one.length_s}
      start={one.kills[0]?.t}
      speed={4}
      step={1}
      markName="kill"
      tracks={one.paths.map(({ who, name, agent, steps }) => {
        const died = deathOf(one, who, name)
        return {
          key: `${who}${name}`,
          name: agent ? `${name}, ${capitalise(agent)}` : name,
          look: EDGE[sides[who]],
          picture: agent && <AgentIcon name={agent} size={32} />,
          steps,
          out: died === undefined ? [] : [[died, Infinity]],
        }
      })}
      marks={one.kills.map((k, i) => ({
        key: String(i),
        t: k.t,
        u: k.u,
        v: k.v,
        name: `${clock(k.t)}: ${k.killer} killed ${k.victim}${k.weapon ? ` with ${capitalise(k.weapon)}` : ''}`,
        look: TEXT[sides[k.who]],
      }))}
      ground={(t) => <Ground one={one} t={t} />}
    >
      {(t) => <Moment one={one} t={t} team={team} events={events} />}
    </MapPlayer>
  )
}
