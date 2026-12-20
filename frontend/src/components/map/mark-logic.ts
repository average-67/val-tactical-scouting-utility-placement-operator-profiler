import type { Side } from '@/api/generated'
import { sideTone, sideWord } from '@/lib/text/format'
import { MapMode, type MapPoint } from './use-map-view'

const BADGE_MIN_SIZE = 18
const ROVING_FROM = 60

export const sideColour = (s?: Side) => `var(--${sideTone(s)})`

export const showBadge = (p: MapPoint, mode: MapMode, size: number) =>
  mode === MapMode.dots && p.badge !== undefined && size >= BADGE_MIN_SIZE

export const markLabel = (p: MapPoint, mode: MapMode, size: number, unit: string) =>
  `${showBadge(p, mode, size) ? `${p.badge}. ` : ''}${p.label}${p.side ? `, ${sideWord(p.side)}` : ''}${p.rate ? `, ${p.rate.count} of ${p.rate.total} ${unit}` : ''}`

export const markTabIndex = (mode: MapMode, count: number, roving: boolean) =>
  mode !== MapMode.heat && count <= ROVING_FROM ? 0 : roving ? 0 : -1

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
