import { describe, expect, it, vi } from 'vitest'
import type { AbilityRow, Spot } from '@/api/generated'
import {
  activeRemovals,
  cellFloor,
  chainAbilities,
  drawCells,
  headlineSpot,
  kindAbility,
  noCellWhy,
  roundPos,
} from '@/components/utility/utility-data'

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

describe('draw cells', () => {
  const cell = (u: number, rounds: number, total: number) => ({
    u,
    v: 0.5,
    count: 9,
    rounds,
    roundsTotal: total,
  })
  it('sums one ability by rounds with each side total', () => {
    const out = drawCells([cell(0.1, 5, 20), cell(0.1, 3, 18)], undefined, 20, {
      ability: 'blaze',
      cut: true,
    })
    expect(out).toEqual({ cells: [{ u: 0.1, v: 0.5, count: 8, total: 38 }], unit: 'rounds' })
  })
  it('falls back to casts when a cut is on and no ability is chosen', () => {
    expect(drawCells([cell(0.1, 5, 20)], [], 20, { cut: true }).unit).toBe('casts')
  })
  it('uses the any-ability cells for the chosen side', () => {
    const any = [
      { cell: 0, side: 'attacker', rounds: { count: 4, total: 10 } },
      { cell: 0, side: 'defender', rounds: { count: 6, total: 12 } },
    ] as never
    const out = drawCells([], any, 20, { side: 'defender', cut: false })
    expect(out.cells[0]).toMatchObject({ count: 6, total: 12 })
  })
  it('clamps a median onto the 0-100 s axis', () => {
    expect([roundPos(-3), roundPos(42), roundPos(130)]).toEqual([0, 42, 100])
  })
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
    expect(chainAbilities('flash_combo', rows)).toEqual(['cascade', 'blaze', 'nebula-dissipate'])
    expect(chainAbilities('flash_chain', rows)).toEqual(['cascade', 'cascade'])
    expect(chainAbilities('flash_wall', [row('blaze', 'wall', 1)])).toEqual(['blaze'])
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
  it('falls back to any class, and skips spots without a place or a sample', () => {
    expect(
      headlineSpot([], [spot('flash', 15), spot('smoke', 19, null), spot('wall', 3)])?.ability,
    ).toBe('flash')
  })
})
