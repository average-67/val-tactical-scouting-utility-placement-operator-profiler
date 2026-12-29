import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { LayoutGrid } from 'lucide-react'
import { GoSign } from '@/components/shared/go'
import { Card } from '@/components/ui/card'
import { mapImage, MapImageKind } from '@/lib/game/val-assets'
import type { Go } from '@/lib/nav/go'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { unitCount } from '@/lib/text/units'

const CARD = 'dark-panel lift block h-full w-full min-w-0 overflow-hidden p-0 text-left'

type MapCardsProps = {
  maps: string[]
  played: Map<string, number | null>
  selected?: string
  linkOf: (map?: string) => Go
  all?: number
  label?: string
  note?: (map: string) => ReactNode
}

export function MapCards({ maps, played, selected, linkOf, all, label, note }: MapCardsProps) {
  const sorted = [...maps].sort((a, b) => (played.get(b) ?? 0) - (played.get(a) ?? 0))
  return (
    <ul
      aria-label={label ?? 'Pick a map'}
      className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4"
    >
      {all !== undefined && (
        <li>
          <Card asChild className={cn(CARD, !selected && 'ring-1 ring-brand')}>
            <Link {...linkOf()} aria-current={!selected || undefined}>
              <span className="grid aspect-[480/105] place-items-center bg-secondary">
                <LayoutGrid aria-hidden className="size-8 text-muted-foreground" />
              </span>
              <span className="block p-4">
                <span className="block font-semibold">
                  All maps
                  <GoSign />
                </span>
                <span className="block text-caption text-faint">{unitCount(all)}</span>
              </span>
            </Link>
          </Card>
        </li>
      )}
      {sorted.map((m) => {
        const n = played.get(m) ?? 0
        return (
          <li key={m}>
            <Card asChild className={cn(CARD, selected === m && 'ring-1 ring-brand')}>
              <Link {...linkOf(m)} aria-current={selected === m || undefined}>
                <img
                  src={mapImage(m, MapImageKind.list)}
                  alt=""
                  className={cn('aspect-[480/105] w-full object-cover', n === 0 && 'opacity-45')}
                />
                <span className="block p-4">
                  <span className="block font-semibold">
                    {mapTitle(m)}
                    <GoSign />
                  </span>
                  <span className="block text-caption text-faint">
                    {note?.(m) ?? (n ? `${unitCount(n)} played` : 'Not played in the window')}
                  </span>
                </span>
              </Link>
            </Card>
          </li>
        )
      })}
    </ul>
  )
}
