export const COLLAGE_MAPS = ['haven', 'split', 'lotus', 'breeze', 'pearl', 'bind', 'fracture']

export const splashUrl = (map: string) => `url(/val/map/splash-${map}.webp)`

export const isMapSlug = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z]{3,12}$/.test(value)
