import { Hint } from '@/components/shared/hint'
import { Seg } from '@/components/shared/layout'
import { mapTitle } from '@/lib/text/format'

const ALL = 'all'

type MapSwitchProps = {
  played: Map<string, number | null>
  map?: string
  onPick: (map: string) => void
  onAll?: () => void
  noAll?: string
}

export function MapSwitch({ played, map, onPick, onAll, noAll }: MapSwitchProps) {
  const maps = [...played]
    .filter(([m, n]) => n || m === map)
    .sort(([, a], [, b]) => (b ?? 0) - (a ?? 0))
    .map(([m]) => m)
  if (map && !maps.includes(map)) maps.push(map)
  return (
    <div className="mt-(--g) flex flex-wrap items-center gap-x-3 gap-y-1">
      <Seg
        label="Map"
        value={map ?? ALL}
        options={[
          ...(onAll ? [[ALL, 'All maps'] as const] : []),
          ...maps.map((m) => [m, mapTitle(m)] as const),
        ]}
        onChange={(v) => (v === ALL ? onAll?.() : onPick(v))}
      />
      {noAll && (
        <Hint tip={noAll}>
          <span className="text-label text-faint underline decoration-dotted underline-offset-4">
            Why not all maps?
          </span>
        </Hint>
      )}
    </div>
  )
}
