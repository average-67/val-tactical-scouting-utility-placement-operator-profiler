import { describe, expect, it } from 'vitest'
import type { AbilityRow, Share, Side, Spot } from '@/api/generated'
import { castersOf, onSideOf, shapeUtility, UtilityClass } from '@/hooks/data/utility-view'

const rate = (count: number, total: number): Share => ({ count, total })
const row = (
  ability: string,
  agent: string,
  cls: string,
  x: number,
  top_player: string | null = null,
) => ({ ability, agent, cls, rounds: rate(x, 20), top_player }) as unknown as AbilityRow
const spot = (ability: string, side: string, players: string[]) =>
  ({ ability, side, players }) as unknown as Spot
const cell = (ability: string, side: Side, count: number, u = 0.1, v = 0.2) => ({
  u,
  v,
  count,
  side,
  ability,
})

const rowsAll = [
  row('smoke-a', 'omen', 'smoke', 12),
  row('trap-b', 'killjoy', 'placeable', 15, 'zed'),
  row('trap-c', 'cypher', 'placeable', 9),
]
const input = {
  rowsAll,
  spots: undefined,
  all: [cell('smoke-a', 'attacker', 10), cell('trap-b', 'defender', 8)],
  agent: [],
  player: [],
  cls: UtilityClass.all,
}

describe('utility view', () => {
  it('castersOf joins the top player with spot players', () => {
    const c = castersOf(rowsAll, [spot('smoke-a', 'attacker', ['kay'])])
    expect([...c.get('trap-b')!]).toEqual(['zed'])
    expect([...c.get('smoke-a')!]).toEqual(['kay'])
  })

  it('onSideOf keeps abilities never seen at all', () => {
    const on = onSideOf([cell('a', 'attacker', 9)], undefined, 'defender')
    expect(on('a')).toBe(false)
    expect(on('unseen')).toBe(true)
  })

  it('orders rows by class then rounds and counts drawn casts', () => {
    const v = shapeUtility(input)
    expect(v.rows.map((r) => r.ability)).toEqual(['trap-b', 'trap-c', 'smoke-a'])
    expect(v.total).toBe(18)
  })

  it('filters by class and side', () => {
    expect(shapeUtility({ ...input, cls: UtilityClass.smoke }).rows.map((r) => r.ability)).toEqual([
      'smoke-a',
    ])
    expect(shapeUtility({ ...input, side: 'attacker' }).base.map((r) => r.ability)).toEqual([
      'smoke-a',
      'trap-c',
    ])
  })

  it('shows every kind when the map has none of the asked one', () => {
    const v = shapeUtility({ ...input, cls: UtilityClass.wall })
    expect(v.shown).toBe(UtilityClass.all)
    expect(v.rows).toHaveLength(3)
  })

  it('keeps an asked kind the other filters leave empty', () => {
    const v = shapeUtility({ ...input, cls: UtilityClass.smoke, agent: ['cypher'] })
    expect(v.shown).toBe(UtilityClass.smoke)
    expect(v.rows).toEqual([])
  })

  it('names a favourite line per placed ability', () => {
    const v = shapeUtility(input)
    expect(v.lines[0].lead).toBe("Killjoy's trap b goes down in 75% of rounds.")
    expect(v.top?.ability).toBe('trap-b')
  })
})
