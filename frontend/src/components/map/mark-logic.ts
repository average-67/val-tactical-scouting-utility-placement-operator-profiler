import type { Side } from '@/api/generated'
import { sideTone, sideWord } from '@/lib/text/format'
import type { MapPoint } from './use-map-view'

export const sideColour = (s?: Side) => `var(--${sideTone(s)})`

export const markLabel = (p: MapPoint, unit: string) =>
  `${p.label}${p.side ? `, ${sideWord(p.side)}` : ''}${p.rate ? `, ${p.rate.count} of ${p.rate.total} ${unit}` : ''}`

export function nextIndex(key: string, at: number, count: number): number | undefined {
  const target = (() => {
    switch (key) {
      case 'ArrowRight':
      case 'ArrowDown':
        return at + 1
      case 'ArrowLeft':
      case 'ArrowUp':
        return at - 1
      case 'Home':
        return 0
      case 'End':
        return count - 1
      default:
        return undefined
    }
  })()
  return target !== undefined && target !== at && target >= 0 && target < count ? target : undefined
}
