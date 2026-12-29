import {
  AccuracyKind,
  type OverviewOut,
  type Share,
  useOverview,
  VetoAction,
  type VetoOut,
  type VetoStep,
  VetoWho,
} from '@/api/generated'
import { Hero, type HeroStat, PictureTile } from '@/components/shared/hero'
import { HoldsUp } from '@/components/shared/holds-up'
import { MapArt } from '@/components/shared/map-image'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useTeamList } from '@/hooks/use-teams'
import { splash } from '@/lib/game/head-art'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { live, numberOf, percentText, xOfN } from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'
import { likelyAt, type Turn } from '@/lib/veto/room'
import { top } from './veto-top'

const recordOn = (o: OverviewOut | undefined, map: string) =>
  o?.maps.find((m) => m.map === map)?.maps

const stat = (label: string, share?: Share | null, unit = 'maps'): HeroStat[] =>
  live(share) ? [{ label, ...numberOf(share, unit) }] : []

/** The maps of the series, in the order they are played: by the veto on this page, else the likely ones. */
const seriesOf = (turns: Turn[], plan: VetoStep[]) =>
  turns
    .filter((t) => t.action !== VetoAction.ban)
    .flatMap((t) => {
      const map = t.map ?? likelyAt(t, plan)
      return map ? [{ map, who: t.who, sure: !!t.map }] : []
    })

const listed = (maps: string[]) => `${maps.slice(0, -1).join(', ')} and ${maps.at(-1)}`

type AnswerProps = { team: string; opponent?: string; window?: string }

type SeriesProps = AnswerProps & { opponent: string; turns: Turn[]; plan: VetoStep[] }

/** The maps to expect against this opponent; they follow the veto played below. */
export function useSeriesTiles({ team, opponent, window, turns, plan }: SeriesProps) {
  const { name } = useTeamList()
  const own = ok(useOverview(team, { window }).data)
  const other = ok(useOverview(opponent, { window }, { query: { enabled: !!opponent } }).data)
  const series = opponent ? seriesOf(turns, plan) : []
  if (series.length < 2) return undefined
  const [first, ...rest] = series
  const who = (w: VetoWho) =>
    w === VetoWho.both ? 'Left over' : `${name(w === VetoWho.team ? team : opponent)} picks it`
  const won = (map: string) => [
    ...stat(`${name(team)} won`, recordOn(own, map)),
    ...stat(`${name(opponent)} won`, recordOn(other, map)),
  ]
  const names = listed(series.map((s) => mapTitle(s.map)))
  return [
    <Hero
      key="answer"
      mark="pin"
      title="Which maps should you prepare?"
      sub="From what both teams banned and picked before. Play the veto below to see it change."
      name={mapTitle(first.map)}
      note={`Map 1, ${who(first.who)}`}
      ground={splash(first.map)}
      stats={won(first.map)}
    >
      {series.every((s) => s.sure) ? `By this veto they play ${names}.` : `Expect ${names}.`}
    </Hero>,
    ...rest.map((s, i) => {
      const [mine, theirs] = won(s.map)
      return (
        <PictureTile
          key={s.map}
          name={`Map ${i + 2}, ${who(s.who).toLowerCase() === 'left over' ? 'left over' : who(s.who)}`}
          call={{
            page: teamTarget(team, 'utility', { map: s.map, window, vs: opponent }),
            title: mapTitle(s.map),
            value: mine ? String(mine.value) : '',
            sample: mine ? `${mine.label} ${mine.sample}` : 'No maps played on it',
            league: theirs && `${theirs.label} ${theirs.value} (${theirs.sample})`,
            art: <MapArt map={s.map} />,
          }}
        />
      )
    }),
  ]
}

type HabitProps = AnswerProps & { veto: VetoOut }

/** What they do in any veto: the map they pick, the one they ban first, the one that is left. */
export function useVetoTiles({ team, window, veto }: HabitProps) {
  const { name } = useTeamList()
  const { row } = useAccuracyRows()
  const own = ok(useOverview(team, { window }).data)
  const ban = top(veto.maps, (m) => m.first_bans)
  const pick = top(
    veto.maps.filter((m) => m.map !== ban?.map),
    (m) => m.picks,
  )
  const left = top(
    veto.maps.filter((m) => m.map !== ban?.map && m.map !== pick?.map),
    (m) => m.decider,
  )
  const side = [
    ...(ban && pick
      ? [
          {
            key: 'ban',
            label: 'They ban first',
            map: ban.map,
            share: ban.first_bans,
            test: <HoldsUp row={row(AccuracyKind.veto_first_ban)} unit="bans" label="First ban" />,
          },
        ]
      : []),
    ...(left
      ? [
          {
            key: 'left',
            label: 'Most often left over',
            map: left.map,
            share: left.decider,
            test: undefined,
          },
        ]
      : []),
  ]
  const main = pick ?? ban
  return [
    <Hero
      key="answer"
      mark="pin"
      title={pick ? 'Which map do they pick?' : 'Which map do they ban first?'}
      sub="Out of the series where the map was in the veto."
      name={main ? mapTitle(main.map) : 'No pattern yet'}
      ground={main && splash(main.map)}
      test={pick && <HoldsUp row={row(AccuracyKind.veto_pick)} unit="picks" />}
      stats={
        main && [
          ...stat(pick ? 'Picked' : 'Banned first', pick ? pick.picks : main.first_bans, 'series'),
          ...stat('Won on it', recordOn(own, main.map)),
          ...stat('Rounds won', own?.maps.find((m) => m.map === main.map)?.rounds, 'rounds'),
        ]
      }
    >
      {main
        ? `The map ${name(team)} ${pick ? 'picks' : 'bans'} most.${pick && ban ? ` ${mapTitle(ban.map)} is what they take away.` : ''}`
        : 'No first ban or pick repeated in two series or more.'}
    </Hero>,
    ...side.map((s) => (
      <PictureTile
        key={s.key}
        name={s.label}
        call={{
          page: teamTarget(team, 'utility', { map: s.map, window }),
          title: mapTitle(s.map),
          value: percentText(s.share),
          sample: xOfN(s.share, 'series'),
          art: <MapArt map={s.map} />,
          test: s.test,
        }}
      />
    )),
  ]
}
