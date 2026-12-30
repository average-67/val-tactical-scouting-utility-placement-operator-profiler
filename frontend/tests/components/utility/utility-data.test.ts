import { describe, expect, it, vi } from 'vitest'
import type { AbilityRow, Spot } from '@/api/generated'
import {
  activeRemovals,
  cellFloor,
  chainOf,
  headlineSpot,
  kindAbility,
  noCellWhy,
} from '@/components/utility/utility-data'

const abilities = (combo: string, rows: Parameters<typeof chainOf>[1]) =>
  chainOf(combo, rows).map((x) => x.ability)

describe('utility data', () => {
  it('names the opponent in the cell floor when one is chosen', () => {
    expect(cellFloor()).toBe('A cell needs 8 casts to show.')
    expect(cellFloor('Fusion')).toBe(
      'A cell needs 8 casts to show, here over the maps against Fusion.',
    )
  })
  it('says too few casts when the ability has a row, none when it has not', () => {
    const why = (hasRow: boolean) => noCellWhy({ ability: 'recon', hasRow })
    expect(why(true)).toContain('too few casts to publish a count.')
    expect(why(false)).toContain('no cast in these maps.')
  })
  it('offers one removal per active filter and clears by key', () => {
    const clear = vi.fn()
    const removals = activeRemovals({
      side: undefined,
      agent: ['sova'],
      player: [],
      ability: undefined,
      clear,
    })
    expect(removals.map((r) => r.label)).toEqual(['Remove Agent: Sova'])
    removals[0].run()
    expect(clear).toHaveBeenCalledWith('agent')
  })
})

describe('utility helpers', () => {
  it('stands for a kind with its most used ability and chains combos', () => {
    const row = (ability: string, cls: string, count: number) =>
      ({ ability, cls, rounds: { count, total: 20 } }) as AbilityRow
    const rows = [
      row('blaze', 'wall', 5),
      row('cascade', 'flash', 9),
      row('nebula-dissipate', 'smoke', 2),
    ]
    expect(kindAbility(rows, 'flash')).toBe('cascade')
    expect(kindAbility(rows, 'recon')).toBeUndefined()
    expect(abilities('flash_combo', rows)).toEqual(['cascade', 'blaze', 'nebula-dissipate'])
    expect(abilities('flash_chain', rows)).toEqual(['cascade', 'cascade'])
    expect(abilities('flash_wall', [row('blaze', 'wall', 1)])).toEqual([undefined, 'blaze'])
  })
})

describe('headlineSpot', () => {
  const spot = (ability: string, count: number, callout: string | null = 'A Main') =>
    ({ ability, callout, side: 'defender', rounds: { count, total: 20 } }) as unknown as Spot
  const rows = [
    { ability: 'trapwire', cls: 'placeable' },
    { ability: 'flash', cls: 'flash' },
  ] as AbilityRow[]
  it('prefers a placed ability over a bigger share of another class', () => {
    expect(headlineSpot(rows, [spot('flash', 19), spot('trapwire', 12)])?.ability).toBe('trapwire')
  })
  it('never names an ability the filters leave out', () => {
    expect(headlineSpot([rows[1]], [spot('trapwire', 19), spot('flash', 12)])?.ability).toBe(
      'flash',
    )
  })
  it('falls back to any class, and skips spots without a place or a sample', () => {
    expect(
      headlineSpot(
        [rows[1], { ability: 'smoke', cls: 'smoke' } as AbilityRow],
        [spot('flash', 15), spot('smoke', 19, null), spot('wall', 3)],
      )?.ability,
    ).toBe('flash')
  })
})
