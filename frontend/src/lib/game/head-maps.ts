import { MAPS } from './val-assets'

export const COLLAGE_MAPS = ['haven', 'split', 'lotus', 'breeze', 'pearl', 'bind', 'fracture']

export const splashUrl = (map: string) => `url(/val/map/splash-${map}.webp)`

export const isMapSlug = (value: unknown): value is string =>
  typeof value === 'string' && MAPS.has(value)
