import type { ReactNode } from 'react'
import { MapSide } from '@/components/map/use-map-view'
import { SideDot } from '@/components/shared/icons'
import { SIDE_LABEL } from '@/lib/text/format'

const option = (side: 'attacker' | 'defender') =>
  [
    MapSide[side],
    <span key={side} className="flex items-center gap-1.5">
      <SideDot side={side} />
      {SIDE_LABEL[side]}
    </span>,
  ] as const

export const SIDE_OPTIONS: readonly (readonly [MapSide, ReactNode])[] = [
  [MapSide.both, 'Both sides'],
  option('attacker'),
  option('defender'),
]
