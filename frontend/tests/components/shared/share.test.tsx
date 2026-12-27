import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Count, Measure, Share } from '@/components/shared/share'

afterEach(cleanup)

describe('Share', () => {
  it('prints the percent first, then x of n', () => {
    render(<Share share={{ count: 75, total: 100 }} unit="rounds" percent />)
    expect(screen.getByText(/75 of 100 rounds/).textContent).toBe('(75 of 100 rounds)')
    expect(screen.getByText(/75%/)).toBeTruthy()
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
