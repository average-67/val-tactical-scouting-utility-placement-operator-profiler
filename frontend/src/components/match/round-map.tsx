import { Flame, Route, Swords } from 'lucide-react'
import {
  type Buy,
  type OneRoundOut,
  type Path,
  type RoundBuys,
  type RoundCast,
  Side,
  StepWho,
} from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Face, KillLine } from '@/components/map/kill-feed'
import { KillMarks } from '@/components/map/kill-marks'
import { MapFloor, MapNames } from '@/components/map/map-floor'
import { MapPlayer } from '@/components/map/map-player'
import { ReachLayer } from '@/components/map/reach-layer'
import {
  at,
  PATHS,
  type ReplayEvent,
  type ReplayLayer,
  type TeamSide,
} from '@/components/map/replay'
import { Note } from '@/components/shared/layout/block'
import { TeamName } from '@/components/shared/layout/names'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { Glyph } from '@/components/shared/pictures/glyph'
import { AbilityIcon, Gun } from '@/components/shared/pictures/icons'
import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import { TeamBadge } from '@/components/teams/team-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useFloor } from '@/hooks/data/use-floor'
import { useRound } from '@/hooks/data/use-one-game'
import { useTeamList } from '@/hooks/data/use-teams'
import { abilityTitle } from '@/lib/map/layer'
import { castReach } from '@/lib/map/reach'
import { tipOn } from '@/lib/app/tips/tips'
import { capitalise, clock, SIDE_LABEL } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { boughtText } from './buys'
import type { MatchPartProps } from './part'
import { deathOf, killText, playerAt, sidesOf, spikeText } from './round-facts'

const TEXT = { [Side.attacker]: 'text-side-1', [Side.defender]: 'text-side-2' }
const EDGE = { [Side.attacker]: 'border-side-1', [Side.defender]: 'border-side-2' }
const CAST_SECONDS = 6
const FLASH = 3

const LAYERS: ReplayLayer[] = [
  { key: 'kills', label: 'Kills', icon: <Swords className="size-4" /> },
  { key: 'utility', label: 'Utility', icon: <Flame className="size-4" /> },
  { key: PATHS, label: 'Paths', icon: <Route className="size-4" /> },
]

const rowOf = (who: StepWho) => (who === StepWho.team ? 0 : 1)

const otherOf = (who: StepWho) => (who === StepWho.team ? StepWho.opponent : StepWho.team)

const spikeMark = (act: string) => (act === 'planted' ? 'spike' : 'scissors')

const castTip = ({ name, ability, t }: RoundCast) =>
  `${name}: ${abilityTitle(ability)}, ${t < 0 ? 'set up before the round began, ' : ''}at the place it was used from`

type NowProps = { one: OneRoundOut; t: number; on: (layer: string) => boolean }

function Casts({ one, casts }: { one: OneRoundOut; casts: RoundCast[] }) {
  const floor = useFloor(one.map)
  const sides = sidesOf(one)
  const { grid, metre } = one
  const keyOf = (c: RoundCast) => `${c.who}${c.name}${c.ability}${c.t}${c.u}${c.v}`
  const reaches = casts.map((c) => {
    const cell = Math.floor(c.v * grid) * grid + Math.floor(c.u * grid)
    const shape = { side: sides[c.who], cell, ability: c.ability, aim: c.aim }
    return castReach(keyOf(c), shape, { floor, metre, grid })
  })
  return (
    <>
      <ReachLayer reaches={reaches} />
      {casts.map((c) => (
        <span
          key={keyOf(c)}
          {...tipOn(castTip(c))}
          className={cn(
            'absolute grid size-6 -translate-1/2 place-items-center rounded-sm border-2 bg-background/80',
            EDGE[sides[c.who]],
          )}
          style={at(c)}
        >
          <AbilityIcon ability={c.ability} size={16} />
        </span>
      ))}
    </>
  )
}

function Ground({ one, t, on }: NowProps) {
  const sides = sidesOf(one)
  const spike = one.spike.findLast((x) => x.t <= t)
  return (
    <>
      {on('utility') && (
        <Casts
          one={one}
          casts={one.casts.filter((c) => c.t <= t && t - Math.max(0, c.t) < CAST_SECONDS)}
        />
      )}
      {on('kills') && (
        <KillMarks
          kills={one.kills.map((k) => ({
            ...k,
            look: TEXT[sides[otherOf(k.who)]],
            name: `${clock(k.t)}: ${killText(k)}`,
          }))}
          t={t}
          flash={FLASH}
        />
      )}
      {spike && (
        <span
          {...tipOn(spikeText(spike))}
          className={cn(
            'absolute grid size-8 -translate-1/2 place-items-center rounded-full bg-background/80',
            TEXT[sides[spike.who]],
          )}
          style={at(spike)}
        >
          <Glyph name={spikeMark(spike.act)} className="size-5" />
        </span>
      )}
    </>
  )
}

type Tag = (slug: string) => string

function eventsOf(one: OneRoundOut, team: string, tag: Tag): ReplayEvent[] {
  const sides = sidesOf(one)
  const face = (who: StepWho, name: string, size: number) => {
    const agent = one.paths.find((p) => p.who === who && p.name === name)?.agent
    return agent && <AgentIcon key={name} name={agent} size={size} />
  }
  const kills = one.kills.map((k, i): ReplayEvent => {
    const other = otherOf(k.who)
    const by = k.weapon ? (
      <Gun weapon={k.weapon} width={48} />
    ) : k.ability ? (
      <AbilityIcon ability={k.ability} size={20} />
    ) : (
      <Glyph name="skull" className={cn('size-4', TEXT[sides[k.who]])} />
    )
    return {
      key: `kill${i}`,
      t: k.t,
      row: rowOf(k.who),
      layer: 'kills',
      name: killText(k),
      look: TEXT[sides[k.who]],
      mark: <Glyph name="skull" className="size-4" />,
      feed: (
        <KillLine
          killer={<Face look={EDGE[sides[k.who]]}>{face(k.who, k.killer, 32)}</Face>}
          assists={k.assists.length > 0 && k.assists.map((a) => face(k.who, a, 16))}
          by={by}
          victim={<Face look={EDGE[sides[other]]}>{face(other, k.victim, 32)}</Face>}
        />
      ),
    }
  })
  const spikes = one.spike.map((x, i): ReplayEvent => {
    const slug = x.who === StepWho.team ? team : one.opponent
    return {
      key: `spike${i}`,
      t: x.t,
      row: rowOf(x.who),
      layer: 'spike',
      name: spikeText(x),
      look: TEXT[sides[x.who]],
      mark: <Glyph name={spikeMark(x.act)} className="size-4" />,
      feed: (
        <KillLine
          killer={<TeamBadge slug={slug} tag={tag(slug)} className="size-8" />}
          by={<Glyph name={spikeMark(x.act)} className={cn('size-6', TEXT[sides[x.who]])} />}
          victim={null}
        />
      ),
    }
  })
  return [...kills, ...spikes].sort((a, b) => a.t - b.t)
}

type SideProps = {
  one: OneRoundOut
  who: StepWho
  slug: string
  t: number
  tag: Tag
  buy?: Buy
}

function sideOf({ one, who, slug, t, tag, buy }: SideProps): TeamSide {
  const side = sidesOf(one)[who]
  const row = (p: Path) => {
    const now = playerAt(one, { who, name: p.name }, t)
    const died = deathOf(one, who, p.name)
    const act = one.spike.findLast(
      (x) => x.t <= t && x.who === who && x.name === p.name && x.act !== 'defuse_started',
    )
    return {
      key: `${who}${p.name}`,
      name: p.name,
      picture: p.agent ? (
        <AgentIcon name={p.agent} player={p.name} size={40} />
      ) : (
        <PlayerFlag handle={p.name} />
      ),
      score: `${p.kills + now.kills}/${p.deaths + now.deaths}/${p.assists + now.assists}`,
      dead: died !== undefined && died <= t,
      extra: (
        <>
          {p.gun && <Gun weapon={p.gun} width={56} />}
          {p.sidearm && <Gun weapon={p.sidearm} width={32} />}
        </>
      ),
      flag: act && (
        <span {...tipOn(spikeText(act))} className={cn('shrink-0', TEXT[side])}>
          <Glyph name={spikeMark(act.act)} className="size-4" />
          <span className="sr-only">{spikeText(act)}</span>
        </span>
      ),
    }
  }
  const alive = one.paths.filter(
    (p) => p.who === who && !((deathOf(one, who, p.name) ?? Infinity) <= t),
  ).length
  return {
    title: (
      <span className="grid w-full gap-0.5">
        <span className={cn('flex min-w-0 items-center gap-1.5', TEXT[side])}>
          <TeamBadge slug={slug} tag={tag(slug)} className="size-5" />
          <span className="truncate">
            <TeamName slug={slug} />
          </span>
        </span>
        <span className="flex justify-between gap-2 font-normal text-muted-foreground tabular-nums">
          <span className="truncate">
            {[SIDE_LABEL[side], buy && boughtText(buy)].filter(Boolean).join(', ')}
          </span>
          <span>{alive} alive</span>
        </span>
      </span>
    ),
    rows: one.paths.filter((p) => p.who === who).map(row),
  }
}

type RoundMapProps = MatchPartProps & {
  number: number
  buys?: RoundBuys
  onNext?: () => void
}

export function RoundMap({ s, game, team, number, buys, onNext }: RoundMapProps) {
  const { pending, res, one } = useRound(team, s.key, game.game_number, number)
  const { options } = useTeamList()
  useRound(team, s.key, game.game_number, number + 1, !!onNext)
  if (pending) return <Skeleton role="status" aria-label="Loading" className="late-in h-120" />
  if (!one) return <FailedNote res={res} />
  if (one.paths.length === 0) return <Note>No replay for this round.</Note>
  const sides = sidesOf(one)
  const tag: Tag = (slug) => options.find((o) => o.slug === slug)?.tag ?? slug.slice(0, 3)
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
      next={onNext && { label: 'Next round', go: onNext }}
      tracks={one.paths.map(({ who, name, agent, steps }) => {
        const died = deathOf(one, who, name)
        return {
          key: `${who}${name}`,
          name: agent ? `${name}, ${capitalise(agent)}` : name,
          look: EDGE[sides[who]],
          ink: TEXT[sides[who]],
          picture: agent && <AgentIcon name={agent} size={32} />,
          steps,
          out: died === undefined ? [] : [[died, Infinity] as const],
          rings: one.casts
            .filter((c) => c.ultimate && c.who === who && c.name === name)
            .map((c) => c.t),
        }
      })}
      events={eventsOf(one, team, tag)}
      layers={LAYERS}
      rows={[`Events of ${tag(team)}`, `Events of ${tag(one.opponent)}`]}
      ground={(t, on) => <Ground one={one} t={t} on={on} />}
      teams={(t) => [
        sideOf({ one, who: StepWho.team, slug: team, t, tag, buy: buys?.team }),
        sideOf({ one, who: StepWho.opponent, slug: one.opponent, t, tag, buy: buys?.opponent }),
      ]}
    />
  )
}
