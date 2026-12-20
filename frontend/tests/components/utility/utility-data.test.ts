import { describe, expect, it, vi } from 'vitest'
import { activeRemovals, cellFloor, drawCells, noCellWhy } from '@/components/utility/utility-data'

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
})
