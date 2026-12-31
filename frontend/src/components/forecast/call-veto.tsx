import {
  type HistorySeries,
  type ReplayOut,
  useHistory,
  VetoAction,
  VetoWho,
} from '@/api/generated'
import { HoldsUp } from '@/components/shared/holds-up'
import { MapImage } from '@/components/shared/map-image'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useCalls } from '@/hooks/use-calls'
import { useLinks } from '@/hooks/use-links'
import { earlier } from '@/lib/forecast/earlier'
import { APP } from '@/lib/game/app'
import { splash } from '@/lib/game/head-art'
import { vetoTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { poolOf, type VetoTurn, vetoTurns } from '@/lib/veto/turns'
import { CallBar, StepMarks } from './call-bar'
import { Mark, Outcome } from './outcome'
import { SeriesEnd } from './series-end'

const TEST = {
  [VetoAction.ban]: 'veto_first_ban',
  [VetoAction.pick]: 'veto_pick',
  [VetoAction.decider]: 'veto_decider',
} as const

type NameOf = (who: VetoWho) => string

const ASKS: Record<VetoAction, (who: string) => string> = {
  ban: (who) => `Which map does ${who} ban first?`,
  pick: (who) => `Which map does ${who} pick?`,
  decider: () => 'Which map is the decider?',
}

const TOOK: Record<VetoAction, (who: string) => string> = {
  ban: (who) => `${who} banned first`,
  pick: (who) => `${who} picked`,
  decider: () => 'Decider',
}

const place = ({ taken, list }: VetoTurn) => {
  const at = list.findIndex((m) => taken.includes(m))
  return at > 0 ? `It was our ${at === 1 ? '2nd' : '3rd'} name.` : undefined
}

type TileProps = { map: string; gone?: string; chosen: boolean; onClick: () => void }

const MapTile = ({ map, gone, chosen, onClick }: TileProps) => (
  <button
    type="button"
    disabled={!!gone}
    aria-pressed={chosen}
    onClick={onClick}
    className={cn(
      'group press relative h-full min-h-28 w-full overflow-hidden rounded-lg bg-black focus-visible:outline-2 focus-visible:outline-ring',
      gone && 'border-border!',
    )}
  >
    <MapImage
      map={map}
      height={180}
      className={cn(
        'block !h-full !w-full transition-transform duration-300',
        gone ? 'opacity-30 grayscale' : 'group-hover:scale-105',
      )}
    />
    <span className="absolute inset-x-0 bottom-0 grid bg-linear-to-t from-black/90 to-transparent px-3 pt-8 pb-2 text-left text-white">
      <span className={cn('text-section font-semibold', gone && 'line-through')}>
        {mapTitle(map)}
      </span>
      {gone && <span className="text-caption">{gone}</span>}
    </span>
    {chosen && (
      <span className="absolute inset-0 rounded-[inherit] bg-accent-tint inset-ring-1 inset-ring-brand" />
    )}
  </button>
)

type CallVetoProps = {
  replay: ReplayOut
  series: HistorySeries
  /** every series of the team, newest first */
  matches: HistorySeries[]
  team: string
  teams: readonly [string, string]
  /** the opponent to plan against, once the series is called */
  vs?: string
}

/** The veto of a past series, one step at a time: name the map, then see it beside ours and why. */
export function CallVeto({ replay, series, matches, team, teams, vs }: CallVetoProps) {
  const { row } = useAccuracyRows()
  const links = useLinks()
  const { turn, ...calls } = useCalls(vetoTurns(replay), `${team}|${series.key}`)
  const nameOf: NameOf = (who) => teams[who === VetoWho.opponent ? 1 : 0]
  const { said, chosen, choose } = calls
  const theirs = ok(useHistory(series.opponent, { window: 'all' }).data)?.matches ?? []
  const why = ({ step }: VetoTurn) =>
    step.who === VetoWho.opponent
      ? earlier(theirs, series.key, step, teams[1])
      : earlier(matches, series.key, step, teams[0])
  const goneAs = (map: string) => {
    const at = turn?.before.find((s) => s.played.includes(map))
    return at && `${at.kind === VetoAction.ban ? 'Banned' : 'Picked'} by ${nameOf(at.who)}`
  }
  const art = (map: string) => (
    <MapImage map={map} width={72} height={48} className="block rounded-md" />
  )
  const behind = said ? turn?.taken[0] : (chosen ?? turn?.before.at(-1)?.played[0])
  return (
    <div className="flex h-full flex-col gap-4">
      <StepMarks calls={calls} />
      {turn ? (
        <div className="stage relative isolate flex min-h-116 grow flex-col gap-4 overflow-clip rounded-lg border border-border p-4 @3xl:p-6">
          {behind && (
            <img
              key={behind}
              src={splash(behind)}
              alt=""
              className={cn(
                'stage-in absolute inset-0 -z-20 size-full object-cover',
                !said && 'opacity-25 [mask-image:linear-gradient(black,transparent)]',
              )}
            />
          )}
          {said && (
            <span className="absolute inset-0 -z-10 bg-radial from-black/80 from-20% to-black/25" />
          )}
          {said ? (
            <Outcome
              title={TOOK[turn.step.kind](nameOf(turn.step.who))}
              taken={turn.taken.map(mapTitle).join(' and ')}
              said={[
                {
                  who: 'You said',
                  name: mapTitle(said.name),
                  art: art(said.name),
                  right: said.you,
                },
                {
                  who: `${APP.name} said`,
                  name: mapTitle(turn.list[0]),
                  art: art(turn.list[0]),
                  right: said.us,
                },
              ]}
              why={[place(turn), why(turn)].filter(Boolean).join(' ')}
            >
              <p className="flex items-center gap-2 text-label text-muted-foreground">
                How often our calls are right
                <HoldsUp row={row(TEST[turn.step.kind])} unit="series" />
              </p>
            </Outcome>
          ) : (
            <>
              <h3 aria-live="polite" className="text-2xl leading-8 font-bold">
                {ASKS[turn.step.kind](nameOf(turn.step.who))}
              </h3>
              <ul
                aria-label="Maps"
                className="grid grow auto-rows-fr grid-cols-2 gap-3 @lg:grid-cols-12"
              >
                {poolOf(series).map((map, i, { length }) => (
                  <li
                    key={map}
                    // a pool of seven fills two rows: four, then three
                    className={length === 7 && i > 3 ? '@lg:col-span-4' : '@lg:col-span-3'}
                  >
                    <MapTile
                      map={map}
                      gone={goneAs(map)}
                      chosen={chosen === map}
                      onClick={() => (chosen === map ? calls.call(map) : choose(map))}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
          <CallBar calls={calls} ask="Choose a map" name={chosen && mapTitle(chosen)} />
        </div>
      ) : (
        <SeriesEnd
          to={vetoTarget(team, { vs })}
          plan="Plan the maps"
          match={links.match(series.key)}
          again={calls.again}
          called={calls.calls.some(Boolean)}
        >
          <Steps turns={vetoTurns(replay)} calls={calls.calls} nameOf={nameOf} why={why} />
        </SeriesEnd>
      )}
    </div>
  )
}

type StepsProps = {
  turns: VetoTurn[]
  calls: ReturnType<typeof useCalls>['calls']
  nameOf: NameOf
  why: (turn: VetoTurn) => string | undefined
}

/** Every step of the series as a picture: what was taken, who had named it, and why where we had not. */
const Steps = ({ turns, calls, nameOf, why }: StepsProps) => (
  <ol className="grid h-full gap-3 @lg:grid-cols-6">
    {turns.map((turn, i) => {
      const { step, taken, list } = turn
      const us = taken.includes(list[0])
      const you = calls[i]
      return (
        <li
          key={turn.id}
          className={cn(
            'relative isolate flex min-h-48 flex-col overflow-hidden rounded-lg bg-black p-3 text-white [--negative:var(--color-white)] [--positive:var(--color-white)] @lg:col-span-2',
            // two wide pictures end the last row of five
            turns.length % 3 === 2 && i >= turns.length - 2 && '@lg:col-span-3',
          )}
        >
          <img
            src={splash(taken[0])}
            alt=""
            className="absolute inset-0 -z-20 size-full object-cover"
          />
          <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/95 from-30% via-black/50 to-black/20" />
          <span className="text-label font-medium text-shadow-sm">
            {TOOK[step.kind](nameOf(step.who))}
          </span>
          <strong className="mt-auto font-heading text-xl leading-7">
            {taken.map(mapTitle).join(' and ')}
          </strong>
          <span className="flex flex-wrap gap-x-4 text-label">
            {you && (
              <span className="flex items-center gap-1">
                <Mark right={you.you} /> You: {mapTitle(you.name)}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Mark right={us} /> {APP.name}: {mapTitle(list[0])}
            </span>
          </span>
          {!us && why(turn) && (
            <span className="mt-1.5 text-caption text-white/80">
              {[place(turn), why(turn)].filter(Boolean).join(' ')}
            </span>
          )}
        </li>
      )
    })}
  </ol>
)
