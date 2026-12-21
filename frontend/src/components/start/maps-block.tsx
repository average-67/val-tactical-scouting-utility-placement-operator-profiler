import type { MapRecord } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { useTop } from '@/hooks/use-top'
import { mapTitle } from '@/lib/text/format'

type MapsBlockProps = { maps: MapRecord[] }

// The map pool in one block: a map image, rounds won as a bar, maps won under the name.
export function MapsBlock({ maps }: MapsBlockProps) {
  const shown = useTop(maps, 10)
  if (maps.length === 0) return null
  return (
    <Block
      title="Which maps win rounds?"
      sub="Share of rounds won per map, most played first. Under the name: maps won."
      lead="Bar past the line: they win more rounds than they lose there."
    >
      <BarList
        wide
        refName="even split"
        items={shown.rows.map((m) => ({
          key: m.map,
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
