import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useStagger } from '@/hooks/use-stagger'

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
  vi.spyOn(performance, 'now').mockReturnValue(8069.413517838903)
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

it('queues an item that shows up while others still play, never two at once', () => {
  let now = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  function Busy({ late }: { late: boolean }) {
    const ref = useStagger<HTMLDivElement>()
    return (
      <div ref={ref}>
        <span className="wipe-in">Map</span>
        <button className="dot-in">Lotus</button>
        {late && <p className="wipe-in">Note</p>}
      </div>
    )
  }
  const { getByText, rerender } = render(<Busy late={false} />)
  now += 100
  rerender(<Busy late />)
  expect(Number(getByText('Note').style.getPropertyValue('--d'))).toBeCloseTo(380 / 240)
})

it('puts a late item into its place in the bar ahead of items still waiting', () => {
  let now = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  function Bar2({ late }: { late: boolean }) {
    const ref = useStagger<HTMLDivElement>()
    return (
      <div ref={ref}>
        {late && <button className="dot-in">Patch</button>}
        <button className="dot-in">Lotus</button>
        <button className="dot-in">Bind</button>
      </div>
    )
  }
  const { getByText, rerender } = render(<Bar2 late={false} />)
  now += 100
  rerender(<Bar2 late />)
  const d = (text: string) => Number(getByText(text).style.getPropertyValue('--d'))
  expect(d('Lotus')).toBe(0)
  expect(d('Patch')).toBeCloseTo(140 / 240)
  expect(d('Bind')).toBe(2)
})

it('schedules one frame for a whole batch of new items, none when nothing waits', () => {
  vi.spyOn(performance, 'now').mockReturnValue(1000)
  const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0)
  function Bar({ n }: { n: number }) {
    const ref = useStagger<HTMLDivElement>()
    return (
      <div ref={ref}>
        {Array.from({ length: n }, (_, i) => (
          <button key={i} className="dot-in">
            {i}
          </button>
        ))}
      </div>
    )
  }
  const { rerender } = render(<Bar n={6} />)
  expect(raf).toHaveBeenCalledTimes(1)
  vi.mocked(performance.now).mockReturnValue(5000)
  rerender(<Bar n={6} />)
  expect(raf).toHaveBeenCalledTimes(1)
})
