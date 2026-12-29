import { type HistorySeries, type ReplayOut, VetoAction, VetoWho } from '@/api/generated'
import { HoldsUp } from '@/components/shared/holds-up'
import { Note } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useCalls } from '@/hooks/use-calls'
import { useLinks } from '@/hooks/use-links'
import { APP } from '@/lib/game/app'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { poolOf, type VetoTurn, vetoTurns } from '@/lib/veto/turns'
import { CallBar } from './call-bar'
import { Outcome } from './outcome'
import { ScoreLine } from './score-line'

const TEST = {
  [VetoAction.ban]: 'veto_first_ban',
  [VetoAction.pick]: 'veto_pick',
  [VetoAction.decider]: 'veto_decider',
} as const

type NameOf = (who: VetoWho) => string

const asks = ({ step }: VetoTurn, nameOf: NameOf) =>
  step.kind === VetoAction.ban
    ? `Which map does ${nameOf(step.who)} ban first?`
    : step.kind === VetoAction.pick
      ? `Which map does ${nameOf(step.who)} pick?`
      : 'Which map is left for last?'

const art = (map: string) => <MapImage map={map} width={144} height={72} className="rounded-md" />

type TileProps = { map: string; gone?: string; chosen: boolean; onClick: () => void }

const MapTile = ({ map, gone, chosen, onClick }: TileProps) => (
  <button
    type="button"
    disabled={!!gone}
    aria-pressed={chosen}
    onClick={onClick}
    className={cn(
      'group relative h-20 w-full overflow-hidden rounded-md focus-visible:outline-2 focus-visible:outline-ring',
      chosen && 'ring-3 ring-brand',
    )}
  >
    <MapImage
      map={map}
      height={80}
      className={cn('block !w-full', gone ? 'opacity-30 grayscale' : 'group-hover:scale-[1.03]')}
    />
    <span className="absolute inset-0 grid content-center bg-black/50 px-2 text-center text-white">
      <span className={cn('text-section font-semibold', gone && 'line-through')}>
        {mapTitle(map)}
      </span>
      {gone && <span className="text-label">{gone}</span>}
    </span>
  </button>
)

type CallVetoProps = {
  replay: ReplayOut
  series: HistorySeries
  teams: readonly [string, string]
}

/** The veto of a past series, one step at a time: name the map, then see it beside ours. */
export function CallVeto({ replay, series, teams }: CallVetoProps) {
  const { row } = useAccuracyRows()
  const links = useLinks()
  const turns = vetoTurns(replay)
  const { turn, ...calls } = useCalls(replay.key, turns)
  if (!turn) return <Note>We made no call on this series.</Note>
  const { open, said, chosen, choose } = calls
  const { step, taken, list, before } = turn
  const nameOf: NameOf = (who) => teams[who === VetoWho.opponent ? 1 : 0]
  const goneAs = (map: string) => {
    const at = before.find((s) => s.played.includes(map))
    return at && `${at.kind === VetoAction.ban ? 'Banned' : 'Picked'} by ${nameOf(at.who)}`
  }
  const right = (map: string) => taken.includes(map)
  return (
    <>
      <ScoreLine {...calls.score} unit="maps" left={turns.length} />
      <div className="mt-4 flex min-h-96 flex-col gap-4 rounded-lg border border-border p-4 lg:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 aria-live="polite" className="text-2xl leading-8 font-bold">
            {asks(turn, nameOf)}
          </h3>
          <p className="text-label text-muted-foreground">
            Call {calls.no} of {turns.length}
          </p>
        </div>
        {open ? (
          <ul aria-label="Maps" className="my-auto grid grid-cols-2 gap-2 md:grid-cols-4">
            {poolOf(series).map((map) => (
              <li key={map}>
                <MapTile
                  map={map}
                  gone={goneAs(map)}
                  chosen={chosen === map}
                  onClick={() => (chosen === map ? calls.call(map) : choose(map))}
                />
              </li>
            ))}
          </ul>
        ) : (
          <Outcome
            said={[
              { who: 'You said', name: mapTitle(said), art: art(said), right: right(said) },
              {
                who: `${APP.name} said`,
                name: mapTitle(list[0]),
                art: art(list[0]),
                right: right(list[0]),
              },
              {
                who: step.who === VetoWho.both ? 'It was' : `${nameOf(step.who)} took`,
                name: taken.map(mapTitle).join(' and '),
                art: art(taken[0]),
              },
            ]}
          >
            <p className="flex items-center gap-2 text-label text-muted-foreground">
              How often our calls are right
              <HoldsUp row={row(TEST[step.kind])} unit="series" />
            </p>
          </Outcome>
        )}
        <CallBar
          calls={calls}
          ask="Choose a map"
          name={chosen && mapTitle(chosen)}
          match={links.match(series.key)}
        />
      </div>
    </>
  )
}
