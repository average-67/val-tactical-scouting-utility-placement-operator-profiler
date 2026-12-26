import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { VetoAction, VetoWho } from '@/api/generated'
import { AfterRows, PlanStrip, mapAnchor, stepName } from '@/components/veto/veto-visual'

describe('veto visuals', () => {
  it('names steps and anchors', () => {
    expect(stepName({ step: 7, action: VetoAction.decider, who: VetoWho.both })).toBe('Decider')
    expect(mapAnchor('lotus')).toBe('veto-map-lotus')
  })
  it('plan card scrolls to the map row', () => {
    const el = document.createElement('div')
    el.id = mapAnchor('ascent')
    el.tabIndex = -1
    el.scrollIntoView = vi.fn()
    document.body.append(el)
    render(
      <PlanStrip
        steps={[
          {
            step: 1,
            action: VetoAction.ban,
            who: VetoWho.team,
            map: 'ascent',
            rate: { count: 3, total: 9 },
          },
        ]}
        whoName={() => 'C9'}
      />,
    )
    expect(screen.getByText(/3 of 9/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /1\. Ban.*Ascent/ }))
    expect(el.scrollIntoView).toHaveBeenCalled()
  })
  it('after rows print x of n series', () => {
    render(<AfterRows rows={[{ gone: 'ascent', then: 'lotus', rate: { count: 4, total: 10 } }]} />)
    expect(screen.getByText(/4 of 10 series/)).toBeTruthy()
  })
})
