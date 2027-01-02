import { AccuracyKind } from '@/api/generated'
import type { Flag, MapReadiness, NextMap } from '@/api/generated'
import { BarList } from '@/components/shared/charts/bars'
import { ShareColumns } from '@/components/shared/charts/share-columns'
import { Block } from '@/components/shared/layout/block'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useLinks } from '@/hooks/address/use-links'
import { MapImage } from '@/components/shared/pictures/map-image'
import { live } from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'

const LABEL = '[--label:calc(5rem+6rem*var(--fs,1))]'

const mapRow = (map: string) => ({
  label: <span className="font-semibold">{mapTitle(map)}</span>,
  icon: <MapImage map={map} width={72} height={36} />,
})

type AfterLostProps = { picks: NextMap[] }

export function AfterLostMapBlock({ picks }: AfterLostProps) {
  const links = useLinks()
  if (!picks.some((p) => p.rate.count > 1)) return null
  return (
    <Block
      mark="pin"
      title="Picks after a loss"
      lead="Higher bar: picked more often after a loss."
      sub="Their own pick in the next game of a series after a lost map."
      few="lost maps"
    >
      <ShareColumns
        label="Picks after a loss"
        unit="lost maps"
        bars={[{ name: 'Picked', look: 'bg-bar' }]}
        items={picks.map((p) => ({
          key: p.map,
          name: mapTitle(p.map),
          picture: <MapImage map={p.map} width={72} height={36} />,
          go: links.map(p.map),
          shares: [p.rate],
        }))}
      />
    </Block>
  )
}

type NotesHeldProps = { maps: MapReadiness[] }

export function NotesHeldBlock({ maps }: NotesHeldProps) {
  const links = useLinks()
  const tried = maps.filter((m) => live(m.lines_held))
  if (tried.length === 0) return null
  return (
    <Block
      mark="pin"
      title="Notes that held"
      lead="Longer bar: more of what we noted came true."
      sub="The notes of past match reports on the map, checked in the series that followed."
      few="notes"
    >
      <BarList
        unit="notes"
        refName="none"
        items={tried.map((m) => ({
          key: m.map,
          label: mapTitle(m.map),
          icon: <MapImage map={m.map} width={48} height={24} />,
          share: m.lines_held,
          link: links.map(m.map),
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
  const links = useLinks()
  const rows = banFlags(flags)
  if (rows.length === 0) return null
  return (
    <Block
      mark="ban"
      title="Best maps banned"
      sub="Series where the opponent's first ban took the map."
      lead="Above the league: opponents take the map away on purpose."
      few="series"
    >
      <div className={LABEL}>
        <BarList
          unit="series"
          refName="league"
          items={rows.map((f) => ({
            key: `${f.kind}${f.subject}`,
            name: `${mapTitle(f.subject ?? '')}, ${BAN_KIND[f.kind as keyof typeof BAN_KIND]}`,
            ...mapRow(f.subject ?? ''),
            link: f.subject ? links.map(f.subject) : undefined,
            note: BAN_KIND[f.kind as keyof typeof BAN_KIND],
            share: { count: f.count, total: f.total },
            ref: f.league ?? undefined,
            test: { row: row(f.kind), unit: 'series' },
          }))}
        />
      </div>
    </Block>
  )
}
