import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AfterRows } from '@/components/veto/veto-visual'

describe('veto visuals', () => {
  it('after rows print x of n series', () => {
    render(<AfterRows rows={[{ gone: 'ascent', then: 'lotus', rate: { count: 4, total: 10 } }]} />)
    expect(screen.getByText(/4 of 10 series/)).toBeTruthy()
  })
})
