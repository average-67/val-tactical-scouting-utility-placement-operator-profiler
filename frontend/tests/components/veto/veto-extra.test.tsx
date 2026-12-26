import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AccuracyKind } from '@/api/generated'
import { OpponentBansBlock, banFlags } from '@/components/veto/veto-extra'

vi.mock('@/hooks/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))

describe('veto extra blocks', () => {
  it('keeps only the opponent-ban flags and prints x of n series', () => {
    const f = (kind: AccuracyKind, subject: string) => ({
      kind,
      subject,
      side: null,
      count: 2,
      total: 13,
      league: { count: 21, total: 130 },
      value: null,
      league_value: null,
    })
    const flags = [
      f(AccuracyKind.operator_agent, 'jett'),
      f(AccuracyKind.protect_most_played, 'lotus'),
    ]
    expect(banFlags(flags)).toHaveLength(1)
    render(<OpponentBansBlock flags={flags} />)
    expect(screen.getByText(/2 of 13/)).toBeTruthy()
  })
})
