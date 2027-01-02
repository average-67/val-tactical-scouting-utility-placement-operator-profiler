import {
  type OverviewOut,
  type Share,
  useHistory,
  useOverview,
  type VetoOut,
} from '@/api/generated'
import { Hero, type HeroStat, PictureTile } from '@/components/shared/cards/hero'
import { MapArt } from '@/components/shared/pictures/map-image'
import { MapName } from '@/components/shared/layout/names'
import { useLinks } from '@/hooks/address/use-links'
import { useTeamList } from '@/hooks/data/use-teams'
import { splash } from '@/lib/game/head-art'
import { TrendLine } from '@/components/shared/charts/trend'
import { mapTrend } from '@/lib/stats/map-trend'
import { trendCard } from '@/lib/stats/trend'
import { ok } from '@/lib/query/api'
import { GREY_UNDER, live, numberOf, pct, percentText, xOfN } from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'
import { top } from './veto-top'

const recordOn = (o: OverviewOut | undefined, map: string) =>
  o?.maps.find((m) => m.map === map)?.maps

const stat = (label: string, share?: Share | null, unit = 'maps'): HeroStat[] =>
  live(share) ? [{ label, ...numberOf(share, unit) }] : []

const noPattern = (read: number) =>
  read < GREY_UNDER
    ? {
        name: 'Too few series',
        why: read ? `Only ${read} series so far.` : 'No series to read yet.',
      }
    : { name: 'No pattern yet', why: 'No first ban or pick repeated in two series or more.' }

type HabitProps = { team: string; window?: string; veto: VetoOut }

export function useVetoTiles({ team, window, veto }: HabitProps) {
  const { name } = useTeamList()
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
            word: 'bans',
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
            word: 'decider',
          },
        ]
      : []),
  ]
  const main = pick ?? ban
  const history = ok(useHistory(team, { window }).data)
  const { picked, won } = mapTrend(history?.matches ?? [], main?.map ?? '')
  const none = noPattern(Math.max(0, ...veto.maps.map((m) => m.bans.total)))
  return [
    <Hero
      key="answer"
      mark="pin"
      title={pick ? 'Top pick' : 'Top first ban'}
      sub="Out of the series where the map was in the veto."
      name={main ? <MapName map={main.map} /> : none.name}
      ground={main && splash(main.map)}
      stats={
        main && [
          ...stat(
            pick ? 'Picked' : 'Banned first',
            pick ? pick.picks : main.first_bans,
            'series',
          ).map((s) => ({
            ...s,
            word: pick ? 'picks' : 'bans',
            ...(pick &&
              picked.length > 0 && {
                trend: <TrendLine values={picked.map((e) => pct(e.share))} />,
                tip: trendCard('Picked', pick.picks, 'series', picked),
              }),
          })),
          ...stat('Won on it', recordOn(own, main.map)).map((s) => ({
            ...s,
            trend: <TrendLine values={won.map((e) => pct(e.share))} />,
            ...(won.length > 0 && {
              tip: trendCard('Won on it', recordOn(own, main.map)!, 'maps', won),
            }),
          })),
          ...stat('Rounds won', own?.maps.find((m) => m.map === main.map)?.rounds, 'rounds'),
        ]
      }
      said={
        <>
          {main
            ? `The map ${name(team)} ${pick ? 'picks' : 'bans'} most.${pick && ban ? ` ${mapTitle(ban.map)} is what they take away.` : ''}`
            : none.why}
        </>
      }
    />,
    ...side.map((s) => (
      <PictureTile
        key={s.key}
        name={s.label}
        call={{
          page: links.map(s.map),
          title: mapTitle(s.map),
          value: percentText(s.share),
          sample: xOfN(s.share, 'series'),
          word: s.word,
          art: <MapArt map={s.map} />,
        }}
      />
    )),
  ]
}
