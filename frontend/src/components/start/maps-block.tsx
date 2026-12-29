import type { MapRecord } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { useTop } from '@/components/shared/use-top'
import { useLinks } from '@/hooks/use-links'
import { gamesLine } from '@/lib/stats/tip'
import { mapTitle } from '@/lib/text/format'

type MapsBlockProps = { maps: MapRecord[]; bothSides?: boolean }

export function MapsBlock({ maps, bothSides }: MapsBlockProps) {
  const shown = useTop('maps', maps)
  const links = useLinks()
  if (maps.length === 0) return null
  return (
    <Block
      mark="pin"
      title="Which maps win rounds?"
      sub="Share of rounds won per map, most played first. Maps won are in the tooltip of each row. The league average is always 50%, because every round has one winner and one loser."
      lead={`Bar past the line: they win more rounds there than the league average.${bothSides ? ' Both sides.' : ''}`}
      few="rounds"
    >
      <div className="[--label:calc(5rem+6rem*var(--fs,1))]">
        <BarList
          refName="league"
          items={shown.rows.map((m) => ({
            key: m.map,
            name: mapTitle(m.map),
            hint: `Maps won: ${gamesLine(m.maps, 'maps')}`,
            label: <span className="text-lg font-semibold">{mapTitle(m.map)}</span>,
            icon: <MapImage map={m.map} width={72} height={36} />,
            share: m.rounds,
            ref: 50,
            link: links.map(m.map),
          }))}
        />
      </div>
      {shown.toggle}
    </Block>
  )
}
