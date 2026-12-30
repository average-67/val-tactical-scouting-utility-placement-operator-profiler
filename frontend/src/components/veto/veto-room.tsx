import { useNavigate } from '@tanstack/react-router'
import { VetoAction, VetoWho } from '@/api/generated'
import type { Share as ShareValue, VetoMap } from '@/api/generated'
import { Seg } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { MapImage } from '@/components/shared/map-image'
import { TeamBadge } from '@/components/teams/team-badge'
import { Button } from '@/components/ui/button'
import { useTeamList } from '@/hooks/use-teams'
import type { VetoPlay } from '@/hooks/use-veto-play'
import { GREY_UNDER } from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { type First, habitAt, namedAt, type Turn } from '@/lib/veto/room'
import { VetoSteps } from './veto-steps'

const { team: US, opponent: THEM, both: BOTH } = VetoWho

const didWhat = ({ action, step }: Turn, by: string) =>
  action === VetoAction.ban
    ? `Banned by ${by}`
    : action === VetoAction.pick
      ? `Map ${step - 2}, picked by ${by}`
      : 'Map 3, decider'

const didAt = ({ action, step }: Turn) =>
  action === VetoAction.pick ? 'picked' : step < 3 ? 'banned first' : 'banned'

const PLACE = ['Most likely', '2nd most likely', '3rd most likely']

type RowProps = {
  map: string
  taken?: Turn
  now?: Turn
  /** its place among our names for this step, from 1; 0 for none */
  place: number
  by: (who: VetoWho) => string
  habits: readonly [ShareValue | undefined, ShareValue | undefined]
  onTake: () => void
}

/** One map as in the game's veto: its picture to press, and beside it what each team did with it at this step. */
function MapRow({ map, taken, now, place, by, habits, onTake }: RowProps) {
  const ban = taken?.action === VetoAction.ban
  const word = now?.action === VetoAction.ban ? 'Ban' : 'Pick'
  const side = (who: VetoWho, share?: ShareValue) => (
    <span
      className={cn(
        'text-label transition-colors duration-300',
        who === US ? 'text-right @max-md:text-left' : '@max-md:text-right',
        now?.who !== who && 'text-faint [&_*]:text-faint',
      )}
    >
      {!taken && now && share && (
        <>
          <span className="sr-only">
            {by(who)} {didAt(now)}{' '}
          </span>
          <Share share={share} unit="series" percent compact />
        </>
      )}
    </span>
  )
  return (
    <li className="grid grid-cols-[7rem_minmax(0,1fr)_7rem] items-center gap-3 @max-md:grid-cols-2 @max-md:gap-1">
      {side(US, habits[0])}
      <button
        type="button"
        aria-disabled={!!taken}
        aria-label={
          taken
            ? undefined
            : `${word} ${mapTitle(map)}${place ? `, ${PLACE[place - 1].toLowerCase()}` : ''}`
        }
        onClick={taken ? undefined : onTake}
        className={cn(
          'group relative h-14 overflow-hidden rounded-md text-left @max-md:order-first @max-md:col-span-2',
          'focus-visible:outline-2 focus-visible:outline-ring',
          place === 1 && 'ring-2 ring-brand',
          taken && !ban && 'ring-1 ring-line-strong',
        )}
      >
        <MapImage
          map={map}
          height={56}
          className={cn(
            'block !w-full transition-[filter,opacity,scale] duration-300',
            ban ? 'opacity-30 grayscale' : !taken && 'group-hover:scale-[1.03]',
          )}
        />
        <span className="absolute inset-0 flex items-center gap-3 bg-linear-to-r from-black/80 via-black/50 to-black/55 px-4 text-white">
          <span className={cn('text-section font-semibold', ban && 'line-through')}>
            {mapTitle(map)}
          </span>{' '}
          <span className="ml-auto text-label">
            {taken ? (
              didWhat(taken, by(taken.who))
            ) : (
              <>
                {place > 0 && <span className="group-hover:hidden">{PLACE[place - 1]}</span>}
                <span className="hidden font-semibold group-hover:inline">{word}</span>
              </>
            )}
          </span>
        </span>
        {taken && <span aria-hidden className="lock-flash absolute inset-0 bg-white" />}
      </button>
      {side(THEM, habits[1])}
    </li>
  )
}

type BansFirstProps = { team: string; opponent: string; first: First }

export function BansFirst({ team, opponent, first }: BansFirstProps) {
  const navigate = useNavigate()
  const { name } = useTeamList()
  const choose = (who: First) =>
    void navigate({
      to: '.',
      replace: true,
      search: (s) => ({ ...s, first: who === THEM ? THEM : undefined, gone: undefined }),
    })
  return (
    <Seg
      label="Bans first"
      value={first}
      options={[
        [US, name(team)],
        [THEM, name(opponent)],
      ]}
      onChange={choose}
    />
  )
}

type VetoRoomProps = { team: string; opponent: string; play: VetoPlay }

/** A best of three, step by step: press a map to ban or pick it, and the next step shows what is likely now. */
export function VetoRoom({ team, opponent, play }: VetoRoomProps) {
  const navigate = useNavigate()
  const { name, options } = useTeamList()
  const { pool, turns, order, series, gone, ours, theirs } = play
  const slugOf = (who: VetoWho) => (who === US ? team : opponent)
  const nameOf = (who: VetoWho) => (who === BOTH ? '' : name(slugOf(who)))
  const tagOf = (who: VetoWho) => options.find((t) => t.slug === slugOf(who))?.tag ?? nameOf(who)
  const now = turns.find((t) => !t.map && t.who !== BOTH)
  const named = now ? namedAt(now, order) : []
  const take = (next: string[]) =>
    void navigate({
      to: '.',
      replace: true,
      search: (s) => ({ ...s, gone: next.join(',') || undefined }),
    })
  const maps = series.map((s) => mapTitle(s.map))
  const listed = `${maps.slice(0, -1).join(', ')} and ${maps.at(-1)}`
  const read = Math.min(seriesRead(ours), seriesRead(theirs))
  const early = read > 0 && read < GREY_UNDER ? `Only ${read} series so far: expect` : 'Expect'
  const at = (list: VetoMap[], map: string) =>
    now && habitAt(now, list.find((m) => m.map === map) ?? EMPTY)
  return (
    <>
      <VetoSteps turns={turns} now={now} plan={order} team={team} opponent={opponent} />
      <div className="my-4 flex min-h-11 flex-wrap items-center gap-3">
        <div aria-live="polite" className="mr-auto">
          <p className="text-section font-semibold">
            {now
              ? `${nameOf(now.who)} ${now.action === VetoAction.ban ? 'bans' : 'picks'} a map`
              : `They play ${listed}`}
          </p>
          {now && maps.length > 1 && (
            <p className="text-label text-muted-foreground">{`${early} ${listed}`}</p>
          )}
        </div>
        {gone.length > 0 && (
          <>
            <Button variant="outline" size="touch" onClick={() => take(gone.slice(0, -1))}>
              Undo
            </Button>
            <Button variant="outline" size="touch" onClick={() => take([])}>
              Start again
            </Button>
          </>
        )}
      </div>
      <div
        aria-hidden
        className="mb-2 grid grid-cols-[7rem_minmax(0,1fr)_7rem] items-center gap-3 text-label text-muted-foreground @max-md:grid-cols-2"
      >
        {[US, THEM].map((who) => (
          <span
            key={who}
            className={cn(
              'flex items-center gap-1.5',
              who === US
                ? 'justify-end @max-md:justify-start'
                : 'col-start-3 @max-md:col-start-2 @max-md:justify-end',
            )}
          >
            <TeamBadge slug={slugOf(who)} tag={tagOf(who)} className="size-5" />
            {now && didAt(now)}
          </span>
        ))}
      </div>
      <ul className="grid gap-2">
        {pool.map((map) => (
          <MapRow
            key={map}
            map={map}
            taken={turns.find((t) => t.map === map)}
            now={now}
            place={named.indexOf(map) + 1}
            by={nameOf}
            habits={[at(ours, map), at(theirs, map)]}
            onTake={() => take([...gone, map])}
          />
        ))}
      </ul>
    </>
  )
}

const seriesRead = (maps: VetoMap[]) => Math.max(0, ...maps.map((m) => m.bans.total))

const NEVER = { count: 0, total: 0 }
const EMPTY: VetoMap = { map: '', bans: NEVER, picks: NEVER, first_bans: NEVER, decider: NEVER }
