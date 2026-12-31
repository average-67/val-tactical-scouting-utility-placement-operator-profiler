import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Spot } from '@/api/generated'
import type { UtilityView } from '@/components/utility/utility-data'

vi.mock('@/components/shared/layout/names', () => ({
  PlayerName: ({ name }: { name: string }) => name,
}))

import { UtilityHero } from '@/components/utility/utility-sections'

const spot = (player: string, callout: string, count: number) =>
  ({
    agent: 'killjoy',
    ability: 'alarmbot',
    side: 'defender',
    callout,
    players: [player],
    rounds: { count, total: 20 },
    median_s: null,
    league: { count: 1, total: 20 },
  }) as unknown as Spot

const view = (player: string[]) =>
  ({
    rows: [{ ability: 'alarmbot', cls: 'placeable' }],
    allowed: new Set(['alarmbot']),
    lines: [],
    map: 'lotus',
    agent: [],
    player,
    spotsOut: { spots: [spot('Bob', 'A Main', 15), spot('Alice', 'B Main', 10)] },
  }) as unknown as UtilityView

it('names a spot of the chosen player, not a teammate with more rounds', () => {
  expect(render(<UtilityHero v={view([])} />).container.textContent).toContain('at A Main')
  expect(render(<UtilityHero v={view(['Alice'])} />).container.textContent).toContain('at B Main')
})
