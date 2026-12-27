import type { CSSProperties } from 'react'
import { portrait } from './val-assets'

const splash = (map: string) => `url(/val/map/splash-${map}.webp)`

/** The banner with nothing chosen: one slice per map. */
export const COLLAGE = ['haven', 'split', 'lotus', 'breeze', 'pearl', 'bind', 'fracture'].map(
  splash,
)

export function picturesOf(pick: string): CSSProperties[] {
  const [map, agent] = pick.split('|')
  return [
    ...(map
      ? [
          {
            backgroundImage: splash(map),
            backgroundSize: 'max(75%, 640px) auto',
            backgroundPosition: 'right 30%',
          },
        ]
      : []),
    ...(agent
      ? [
          {
            backgroundImage: `url(${portrait(agent)})`,
            backgroundSize: 'auto 190%',
            backgroundPosition: '88% 8%',
          },
        ]
      : []),
  ]
}
