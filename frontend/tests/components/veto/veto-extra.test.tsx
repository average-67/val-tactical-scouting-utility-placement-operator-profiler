import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BoardBlock, ReadinessBlock } from '@/components/veto/veto-extra'

describe('veto extra blocks', () => {
  it('prints readiness as x of n lines', () => {
    render(<ReadinessBlock rows={[{ map: 'ascent', lines_held: { count: 3, total: 9 } }]} />)
    expect(screen.getByText(/3 of 9 lines/)).toBeTruthy()
  })
  it('prints the board as x of n series', () => {
    render(
      <BoardBlock
        rows={[{ map: 'lotus', picked: { count: 4, total: 12 }, left: { count: 2, total: 12 } }]}
      />,
    )
    expect(screen.getByText(/4 of 12 series/)).toBeTruthy()
    expect(screen.getByText(/2 of 12 series/)).toBeTruthy()
  })
})
