import { AccuracyKind } from '@/api/generated'
import type { Flag, MapReadiness, NextMap } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { MapImage } from '@/components/shared/map-image'
import { live } from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'

type AfterLostProps = { picks: NextMap[] }

export function AfterLostMapBlock({ picks }: AfterLostProps) {
  if (!picks.some((p) => p.rate.count > 1)) return null
  return (
    <Block
      mark="pin"
      title="Which map do they pick after losing one?"
      lead="Longer bar: picked more often after a loss."
      sub="Their own pick in the next game of a series after a lost map."
    >
      <BarList
        unit="lost maps"
        items={picks.map((p) => ({
          key: p.map,
          label: mapTitle(p.map),
          icon: <MapImage map={p.map} width={44} height={20} />,
          share: p.rate,
        }))}
      />
    </Block>
  )
}

type NotesHeldProps = { maps: MapReadiness[] }

/** How far the notes for a map can be trusted: how many of them came true in the series after. */
export function NotesHeldBlock({ maps }: NotesHeldProps) {
  const tried = maps.filter((m) => live(m.lines_held))
  if (tried.length === 0) return null
  return (
    <Block
      mark="pin"
      title="Do our notes on a map hold?"
      lead="Longer bar: more of what we noted came true."
      sub="The notes of past match reports on the map, checked in the series that followed."
    >
      <BarList
        unit="notes"
        refName="none"
        items={tried.map((m) => ({
          key: m.map,
          label: mapTitle(m.map),
          icon: <MapImage map={m.map} width={44} height={20} />,
          share: m.lines_held,
        }))}
      />
    </Block>
  )
}

const BAN_KIND = {
  [AccuracyKind.protect_most_played]: 'most played',
  [AccuracyKind.protect_best_win_rate]: 'best win rate',
} as const

export const banFlags = (flags: Flag[]) => flags.filter((f) => f.kind in BAN_KIND)

type OppBansProps = { flags: Flag[] }

export function OpponentBansBlock({ flags }: OppBansProps) {
  const { row } = useAccuracyRows()
  const rows = banFlags(flags)
  if (rows.length === 0) return null
  return (
    <Block
      mark="ban"
      title="Do opponents ban their best maps?"
      sub="Series where the opponent's first ban took the map."
      lead="Past the league line: opponents take the map away on purpose."
    >
      <BarList
        unit="series"
        refName="league"
        items={rows.map((f) => ({
          key: `${f.kind}${f.subject}`,
          icon: <MapImage map={f.subject ?? ''} width={44} height={20} />,
          label: `${mapTitle(f.subject ?? '')}, ${BAN_KIND[f.kind as keyof typeof BAN_KIND]}`,
          share: { count: f.count, total: f.total },
          ref: f.league ?? undefined,
          test: { row: row(f.kind), unit: 'series' },
        }))}
      />
    </Block>
  )
}
