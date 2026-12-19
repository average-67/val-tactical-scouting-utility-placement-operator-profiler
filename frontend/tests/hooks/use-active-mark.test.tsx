import { render } from '@testing-library/react'
import { beforeAll, expect, it, vi } from 'vitest'
import { useActiveMark } from '@/hooks/use-active-mark'

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return Number(this.dataset.top ?? 0)
  })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(38)
})

function Nav({ at }: { at?: string }) {
  const { list, mark } = useActiveMark(at)
  return (
    <nav ref={list}>
      <span ref={mark} data-testid="mark" />
      {['0', '225'].map((top) => (
        <a key={top} data-top={top} aria-current={at === top ? 'page' : undefined}>
          {top}
        </a>
      ))}
    </nav>
  )
}

it('sits on the active link and hides when no link is active', () => {
  const { getByTestId, rerender } = render(<Nav at="0" />)
  const mark = getByTestId('mark')
  expect([mark.hidden, mark.style.translate, mark.style.height]).toEqual([false, '0 0px', '38px'])
  rerender(<Nav at="225" />)
  expect([mark.style.translate, mark.style.transition]).toEqual(['0 225px', ''])
  rerender(<Nav />)
  expect(mark.hidden).toBe(true)
})
