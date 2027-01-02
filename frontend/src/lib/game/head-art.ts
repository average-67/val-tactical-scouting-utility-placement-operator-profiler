import type { Picture } from '@/lib/app/head-picture'
import { MapImageKind, mapImage, portrait } from './val-assets'

export const splash = (map: string) => `/val/map/splash-${map}.webp`
export const still = (map: string) => mapImage(map, MapImageKind.list)

export const COLLAGE = ['haven', 'split', 'lotus', 'breeze', 'pearl', 'bind', 'fracture']

export const picturesOf = (map?: string, agent?: string): Picture[] => [
  ...(map ? [{ image: splash(map), size: 'max(56%, 37.5rem) auto', at: 'right 34%' }] : []),
  ...(agent ? [{ image: portrait(agent), size: 'auto 150%', at: '86% 6%' }] : []),
]
