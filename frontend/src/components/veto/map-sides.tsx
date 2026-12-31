import type { VetoSide } from '@/api/generated'
import { BarList } from '@/components/shared/charts/bars'
import { Block, SubHead } from '@/components/shared/layout/block'
import { MapImage } from '@/components/shared/pictures/map-image'
import { useLinks } from '@/hooks/address/use-links'
import { live } from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'

const GROUPS = [
  { key: 'chosen', title: 'They choose attack on your pick' },
  { key: 'given', title: 'They get attack on their own pick' },
] as const

type MapSidesBlockProps = { sides: VetoSide[] }

export function MapSidesBlock({ sides }: MapSidesBlockProps) {
  const links = useLinks()
  if (sides.length === 0) return null
  return (
    <Block
      mark="pin"
      title="Attack or defence first?"
      lead="Longer bar: they start on attack more often."
      sub="The team that did not pick the map chooses its starting side. Maps a team picked in the veto."
      few="maps"
    >
      <div className="grid gap-x-(--g) gap-y-6 @2xl:grid-cols-2">
        {GROUPS.map(({ key, title }) => {
          const rows = sides
            .filter((s) => live(s[key]))
            .toSorted((a, b) => b[key].total - a[key].total || a.map.localeCompare(b.map))
          return (
            <section key={key} className="[--label:calc(5rem+6rem*var(--fs,1))]">
              <SubHead>{title}</SubHead>
              <BarList
                unit="maps"
                refName="none"
                items={rows.map((s) => ({
                  key: s.map,
                  name: mapTitle(s.map),
                  label: <span className="font-semibold">{mapTitle(s.map)}</span>,
                  icon: <MapImage map={s.map} width={72} height={36} />,
                  share: s[key],
                  fill: 'bg-side-1',
                  link: links.map(s.map),
                }))}
              />
            </section>
          )
        })}
      </div>
    </Block>
  )
}
