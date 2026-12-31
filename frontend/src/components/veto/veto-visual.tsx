import { ArrowRight } from 'lucide-react'
import type { VetoFollow } from '@/api/generated'
import { BarList } from '@/components/shared/charts/bars'
import { GoLink } from '@/components/shared/layout/go'
import { MapImage } from '@/components/shared/pictures/map-image'
import { Share } from '@/components/shared/charts/share'
import { useLinks } from '@/hooks/address/use-links'
import type { Go } from '@/lib/nav/go'
import { mapTitle } from '@/lib/text/format'

type MapNameProps = { map: string; go: Go }

const MapName = ({ map, go }: MapNameProps) => (
  <span className="flex min-w-0 items-center gap-2">
    <MapImage map={map} width={48} height={24} />
    <GoLink go={go}>{mapTitle(map)}</GoLink>
  </span>
)

type AfterRowsProps = { rows: VetoFollow[] }

export function AfterRows({ rows }: AfterRowsProps) {
  const links = useLinks()
  return (
    <BarList
      wide
      unit="series"
      items={rows.map((a) => ({
        key: `${a.gone}${a.then}`,
        name: `${mapTitle(a.then)} after ${mapTitle(a.gone)} is gone`,
        label: (
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <MapName map={a.gone} go={links.map(a.gone)} />
            <ArrowRight aria-label="then picks" className="size-4 shrink-0 text-faint" />
            <MapName map={a.then} go={links.map(a.then)} />
          </span>
        ),
        share: a.rate,
        text: <Share share={a.rate} unit="series" percent />,
      }))}
    />
  )
}
