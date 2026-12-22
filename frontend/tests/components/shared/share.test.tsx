import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { GamesLink } from '@/components/shared/games-link'
import { HoldsUp } from '@/components/shared/holds-up'
import { Count, Measure, Share } from '@/components/shared/share'

afterEach(cleanup)

describe('Share', () => {
  it('prints x of n with percent', () => {
    render(<Share share={{ count: 75, total: 100 }} unit="rounds" percent />)
    expect(screen.getByText(/75 of 100 rounds/).textContent).toContain('(75%)')
  })
  it('greys a small sample and drops the percent', () => {
    render(<Share share={{ count: 3, total: 7 }} unit="rounds" percent />)
    const el = screen.getByText(/3 of 7 rounds/)
    expect(el.className).toContain('text-muted-foreground')
    expect(el.textContent).not.toContain('%')
  })
  it('says none for no sample', () => {
    render(<Share share={{ count: 0, total: 0 }} unit="rounds" />)
    expect(screen.getByText('none in this window')).toBeTruthy()
  })
})

describe('Measure and Count', () => {
  it('shows value, unit and games', () => {
    render(<Measure value={415} unit="gold at 15:00" games={22} />)
    expect(screen.getByText(/415 gold at 15:00/).textContent).toContain('22 games')
    render(<Count value={4} />)
    expect(screen.getByText('4')).toBeTruthy()
  })
})

describe('GamesLink', () => {
  it('opens a given list', () => {
    render(<GamesLink items={[{ id: 'a', label: 'Ascent, 3 Mar' }]}>12</GamesLink>)
    fireEvent.click(screen.getByRole('button', { name: '12' }))
    expect(screen.getByText('Ascent, 3 Mar')).toBeTruthy()
  })
  it('runs the loader on first open', async () => {
    render(<GamesLink load={async () => [{ id: 'b', label: 'Bind' }]}>5</GamesLink>)
    fireEvent.click(screen.getByRole('button'))
    await waitFor(() => expect(screen.getByText('Bind')).toBeTruthy())
  })
})

describe('HoldsUp', () => {
  const row = {
    kind: 'comp' as const,
    ours: { count: 68, total: 100 },
    guess: { count: 53, total: 100 },
    sample: null,
    sample_unit: null,
    better: true,
    result: 'holds_up' as const,
  }
  it('tells held and guess', () => {
    render(<HoldsUp row={row} />)
    expect(
      screen.getByText(
        /Tested on later games: right in 68 of 100 maps \(68%\), a plain guess in 53%/,
      ),
    ).toBeTruthy()
  })
  it('history only and too few', () => {
    render(<HoldsUp row={{ ...row, better: false, result: 'record_only' }} />)
    expect(screen.getByText('History only')).toBeTruthy()
    render(<HoldsUp />)
    expect(screen.getByText('Too few games')).toBeTruthy()
  })
})
