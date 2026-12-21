import { MAPS } from './val-assets'

export const isMapSlug = (value: unknown): value is string =>
  typeof value === 'string' && MAPS.has(value)
