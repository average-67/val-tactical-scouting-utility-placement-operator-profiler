import type { ReactNode } from 'react'
import { AgentArt, AgentIcon } from '@/components/shared/agent-icon'
import type { GlyphName } from '@/lib/game/glyphs'
import { splash } from '@/lib/game/head-art'
import { MapImageKind, mapImage, portrait } from '@/lib/game/val-assets'
import { MapArt } from '@/components/shared/map-image'
import { Gun } from '@/components/shared/icons'
import { cn } from '@/lib/utils'

/** Examples for `/design`: real agents, made-up numbers. */
export const UNIT = 'rounds'
export const MARKS = ['crosshair', 'scope', 'spike', 'credits'] as const satisfies GlyphName[]

export const picture = (name: string, size: number, className?: string): ReactNode => (
  <AgentIcon name={name.toLowerCase()} size={size} className={cn('rounded-md', className)} />
)
export const photo = (name: string): ReactNode => <AgentArt name={name} />
export const ROWS = [
  { name: 'Jett', own: [31, 48], other: [22, 51] },
  { name: 'Omen', own: [24, 48], other: [30, 51] },
  { name: 'Sova', own: [19, 48], other: [12, 51] },
  { name: 'Killjoy', own: [12, 48], other: [27, 51] },
  { name: 'Raze', own: [9, 48], other: [6, 51] },
] as const
export const SIDES = ['Attack', 'Defence'] as const
export const WHO = {
  name: 'Jett',
  role: 'Duelist',
  rows: [
    { name: 'Kills a map', value: '18.2' },
    { name: 'Deaths a map', value: '13.1' },
    { name: 'Assists a map', value: '4.0' },
  ],
  player: 'Kestrel',
  gear: {
    name: 'Operator',
    counted: 'Share of their gun kills',
    unit: 'kills',
    picture: <Gun weapon="operator" width={64} />,
  },
  place: {
    name: 'Split',
    picture: (
      <img
        src={mapImage('split', MapImageKind.list)}
        alt=""
        className="h-9 w-16 rounded-md object-cover"
      />
    ),
  },
}
export const HERO = {
  name: 'Split',
  ground: splash('split'),
  figure: portrait('omen'),
  beside: ['haven', 'lotus'].map((map) => ({
    title: map === 'haven' ? 'Haven' : 'Lotus',
    art: <MapArt map={map} />,
  })),
}
