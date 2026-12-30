import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Share } from '@/components/shared/share'

afterEach(cleanup)

describe('Share', () => {
  it('prints the percent first, then x of n', () => {
    render(<Share share={{ count: 75, total: 100 }} unit="rounds" percent />)
    expect(screen.getByText(/75\/100 rounds/).textContent).toBe(' (75/100 rounds)')
    expect(screen.getByText(/75%/)).toBeTruthy()
  })
  it('greys a small sample and keeps the percent', () => {
    render(<Share share={{ count: 3, total: 7 }} unit="rounds" percent />)
    const el = screen.getByText(/43%/)
    expect(el.parentElement!.className).toContain('text-muted-foreground')
    expect(el.textContent).toBe('43% (3/7 rounds)')
  })
  it('says none for no sample', () => {
    render(<Share share={{ count: 0, total: 0 }} unit="rounds" />)
    expect(screen.getByText('none in this window')).toBeTruthy()
  })
})
