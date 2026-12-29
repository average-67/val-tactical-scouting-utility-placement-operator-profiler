import { ArrowRight } from 'lucide-react'
import type { VetoFollow } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { mapTitle } from '@/lib/text/format'

type MapNameProps = { map: string }

const MapName = ({ map }: MapNameProps) => (
  <span className="flex min-w-0 items-center gap-2">
    <MapImage map={map} width={44} height={22} />
    <span className="truncate">{mapTitle(map)}</span>
  </span>
)

export const AfterRows = ({ rows }: { rows: VetoFollow[] }) => (
  <BarList
    wide
    unit="series"
    items={rows.map((a) => ({
      key: `${a.gone}${a.then}`,
      name: `${mapTitle(a.then)} after ${mapTitle(a.gone)} is gone`,
      label: (
        <span className="flex min-w-0 items-center gap-2">
          <MapName map={a.gone} />
          <ArrowRight aria-label="then picks" className="size-4 shrink-0 text-faint" />
          <MapName map={a.then} />
        </span>
      ),
      share: a.rate,
      text: <Share share={a.rate} unit="series" percent />,
    }))}
  />
)
