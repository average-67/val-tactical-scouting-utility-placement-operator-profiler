import type { Picture } from '@/lib/app/head-picture'
import { MapImageKind, mapImage, portrait } from './val-assets'

/** A map across a whole tile: 1920 px. */
export const splash = (map: string) => `/val/map/splash-${map}.webp`
/** The same picture at 720 px, for a slim bar and small tiles. */
export const still = (map: string) => mapImage(map, MapImageKind.list)

/** The banner of a page without a team: one slice per map. */
export const COLLAGE = ['haven', 'split', 'lotus', 'breeze', 'pearl', 'bind', 'fracture']

export const picturesOf = (map?: string, agent?: string): Picture[] => [
  ...(map ? [{ image: splash(map), size: 'max(56%, 600px) auto', at: 'right 34%' }] : []),
  ...(agent ? [{ image: portrait(agent), size: 'auto 150%', at: '86% 6%' }] : []),
]
