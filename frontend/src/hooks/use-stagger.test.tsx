import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useStagger } from './use-stagger'

function Bar() {
  const ref = useStagger<HTMLDivElement>()
  return (
    <div ref={ref}>
      <span className="wipe-in">Map</span>
      <div>
        <button className="dot-in">Lotus</button>
        <button className="dot-in">Bind</button>
      </div>
      <div className="pop-in">
        <button className="dot-in">Inside</button>
      </div>
    </div>
  )
}

it('numbers the filter items in page order, leaving popovers out', () => {
  const { getByText } = render(<Bar />)
  const d = (text: string) => getByText(text).style.getPropertyValue('--d')
  expect([d('Map'), d('Lotus'), d('Bind')]).toEqual(['0', '1', '2'])
  expect(d('Inside')).toBe('')
})

it('starts an item that shows up after its turn at once', () => {
  let now = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  function Late({ late }: { late: boolean }) {
    const ref = useStagger<HTMLDivElement>()
    return (
      <div ref={ref}>
        <span className="wipe-in">Map</span>
        {late && <p className="wipe-in">Note</p>}
      </div>
    )
  }
  const { getByText, rerender } = render(<Late late={false} />)
  now += 400
  rerender(<Late late />)
  expect(getByText('Map').style.getPropertyValue('--d')).toBe('0')
  expect(getByText('Note').style.getPropertyValue('--d')).toBe('0')
})
