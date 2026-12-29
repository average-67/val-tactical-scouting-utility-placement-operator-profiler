import {
  AccuracyKind,
  type OverviewOut,
  type Share,
  useOverview,
  useVeto,
  VetoAction,
  type VetoMap,
  type VetoOut,
  type VetoStep,
  VetoWho,
} from '@/api/generated'
import { Hero, type HeroStat, PictureTile } from '@/components/shared/hero'
import { HoldsUp } from '@/components/shared/holds-up'
import { MapArt } from '@/components/shared/map-image'
import { MapName } from '@/components/shared/names'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import { splash } from '@/lib/game/head-art'
import { ok } from '@/lib/query/api'
import { GREY_UNDER, live, numberOf, percentText, xOfN } from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'
import { mapsAt, type Turn } from '@/lib/veto/room'
import { top } from './veto-top'

const recordOn = (o: OverviewOut | undefined, map: string) =>
  o?.maps.find((m) => m.map === map)?.maps

const stat = (label: string, share?: Share | null, unit = 'maps'): HeroStat[] =>
  live(share) ? [{ label, ...numberOf(share, unit) }] : []

/** The maps of the series, in the order they are played: by the veto on this page, else the likely ones. */
const seriesOf = (turns: Turn[], plan: VetoStep[]) => {
  const maps = mapsAt(turns, plan)
  return turns.flatMap((t, i) => {
    const map = maps[i]
    return map && t.action !== VetoAction.ban ? [{ map, who: t.who, sure: !!t.map }] : []
  })
}

const listed = (maps: string[]) => `${maps.slice(0, -1).join(', ')} and ${maps.at(-1)}`

const seriesRead = (veto?: VetoMap[]) => Math.max(0, ...(veto ?? []).map((m) => m.bans.total))

type AnswerProps = { team: string; opponent?: string; window?: string }

type SeriesProps = AnswerProps & {
  opponent: string
  turns: Turn[]
  plan: VetoStep[]
  veto?: VetoMap[]
}

/** The maps to expect against this opponent; they follow the veto played below. */
export function useSeriesTiles({ team, opponent, window, turns, plan, veto }: SeriesProps) {
  const { name } = useTeamList()
  const links = useLinks()
  const theirVeto = ok(useVeto(opponent, { window }, { query: { enabled: !!opponent } }).data)?.maps
  const own = ok(useOverview(team, { window }).data)
  const other = ok(useOverview(opponent, { window }, { query: { enabled: !!opponent } }).data)
  const series = opponent ? seriesOf(turns, plan) : []
  if (series.length < 2) return undefined
  const [first, ...rest] = series
  const who = (w: VetoWho) =>
    w === VetoWho.both ? 'decider' : `${name(w === VetoWho.team ? team : opponent)} picks it`
  const won = (map: string) => [
    ...stat(`${name(team)} won`, recordOn(own, map)),
    ...stat(`${name(opponent)} won`, recordOn(other, map)),
  ]
  const names = listed(series.map((s) => mapTitle(s.map)))
  const sure = series.every((s) => s.sure)
  const n = Math.min(seriesRead(veto), seriesRead(theirVeto))
  const early = !sure && n > 0 && n < GREY_UNDER ? `Only ${n} series so far: ` : ''
  return [
    <Hero
      key="answer"
      mark="pin"
      title="Which maps should you prepare?"
      sub="From what both teams banned and picked before. Play the veto below to see it change."
      name={<MapName map={first.map} />}
      note={`Map 1, ${who(first.who)}`}
      ground={splash(first.map)}
      stats={won(first.map)}
    >
      {sure
        ? `By this veto they play ${names}.`
        : `${early}${early ? 'expect' : 'Expect'} ${names}.`}
    </Hero>,
    ...rest.map((s, i) => {
      const [mine] = stat(`${name(team)} won`, recordOn(own, s.map))
      const [theirs] = stat(`${name(opponent)} won`, recordOn(other, s.map))
      return (
        <PictureTile
          key={s.map}
          name={`Map ${i + 2}, ${who(s.who)}`}
          call={{
            page: links.map(s.map),
            title: mapTitle(s.map),
            value: mine ? String(mine.value) : '—',
            few: mine ? mine.few : true,
            sample: !mine
              ? 'No maps played on it'
              : mine.few
                ? `${mine.sample} ${mine.label}`
                : `${mine.label} ${mine.sample}`,
            league:
              theirs &&
              `${theirs.label} ${theirs.value} ${theirs.few ? theirs.sample : `(${theirs.sample})`}`,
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
  const links = useLinks()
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
            label: 'Most often the decider',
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
      name={main ? <MapName map={main.map} /> : 'No pattern yet'}
      ground={main && splash(main.map)}
      stats={
        main && [
          ...stat(
            pick ? 'Picked' : 'Banned first',
            pick ? pick.picks : main.first_bans,
            'series',
          ).map((s) => ({
            ...s,
            test: pick && <HoldsUp row={row(AccuracyKind.veto_pick)} unit="picks" />,
          })),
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
          page: links.map(s.map),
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
