import type { MapRecord } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { useTop } from '@/hooks/use-top'
import { gamesLine } from '@/lib/stats/tip'
import { mapTitle } from '@/lib/text/format'

type MapsBlockProps = { maps: MapRecord[]; bothSides?: boolean }

export function MapsBlock({ maps, bothSides }: MapsBlockProps) {
  const shown = useTop(maps, 10)
  if (maps.length === 0) return null
  return (
    <Block
      mark="pin"
      title="Which maps win rounds?"
      sub="Share of rounds won per map, most played first. Under the name: maps won."
      lead={`Bar past the line: they win more rounds than they lose there.${bothSides ? ' Both sides.' : ''}`}
    >
      <BarList
        wide
        refName="even"
        items={shown.rows.map((m) => ({
          key: m.map,
          name: mapTitle(m.map),
          hint: `Maps won: ${gamesLine(m.maps, 'maps')}`,
          label: (
            <span className="block min-w-0">
              <span className="block truncate">{mapTitle(m.map)}</span>
              <span className="block truncate text-caption text-muted-foreground">
                won <Share share={m.maps} unit="maps" percent />
              </span>
            </span>
          ),
          icon: <MapImage map={m.map} width={72} height={36} />,
          share: m.rounds,
          ref: 50,
        }))}
      />
      {shown.toggle}
    </Block>
  )
}
