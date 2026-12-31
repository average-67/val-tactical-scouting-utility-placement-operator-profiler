import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Hint, Tip } from '@/components/shared/hint'
import { TipLayer } from '@/components/shared/tip-layer'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const rest = (ms: number) => act(() => vi.advanceTimersByTime(ms))

const bubble = () => screen.queryByText('More detail', { selector: '[data-state]' })

describe('Hint', () => {
  it('opens after the mouse rests on it', () => {
    vi.useFakeTimers()
    render(<Hint tip="More detail">Title</Hint>)
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Title' }), { pointerType: 'mouse' })
    expect(bubble()).toBeNull()
    rest(300)
    expect(bubble()).not.toBeNull()
  })

  it('stays shut when the mouse passes over quickly', () => {
    vi.useFakeTimers()
    render(<Hint tip="More detail">Title</Hint>)
    const title = screen.getByRole('button', { name: 'Title' })
    fireEvent.pointerEnter(title, { pointerType: 'mouse' })
    rest(100)
    fireEvent.pointerLeave(title, { pointerType: 'mouse' })
    rest(500)
    expect(bubble()).toBeNull()
  })

  it('opens on tap', () => {
    render(<Hint tip="More detail">Title</Hint>)
    fireEvent.click(screen.getByRole('button', { name: 'Title' }))
    expect(bubble()).not.toBeNull()
  })

  it('stays open when a hovering mouse clicks the title', () => {
    render(<Hint tip="More detail">Title</Hint>)
    vi.useFakeTimers()
    const title = screen.getByRole('button', { name: 'Title' })
    fireEvent.pointerEnter(title, { pointerType: 'mouse' })
    rest(300)
    fireEvent.click(title)
    expect(bubble()).not.toBeNull()
  })

  it.each([
    [800, 'top'],
    [1280, 'right'],
  ])('in a window of %i px stands %s of a title', (width, side) => {
    const matchMedia = (query: string) => ({ matches: width <= Number(/\d+/.exec(query)![0]) })
    vi.stubGlobal('matchMedia', matchMedia)
    render(
      <Hint tip="More detail" side="right">
        Title
      </Hint>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Title' }))
    expect(bubble()!.dataset.side).toBe(side)
  })

  it('ignores touch pointer enter', () => {
    render(<Hint tip="More detail">Title</Hint>)
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Title' }), { pointerType: 'touch' })
    expect(bubble()).toBeNull()
  })

  it('describes the title for assistive tech', () => {
    render(<Hint tip="More detail">Title</Hint>)
    const id = screen.getByRole('button', { name: 'Title' }).getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(id)?.textContent).toBe('More detail')
  })
})

const focus = (el: Element) => {
  vi.spyOn(el, 'matches').mockImplementation((asked) => asked === ':focus-visible')
  fireEvent.focusIn(el)
}

const layered = (children: ReactNode) =>
  render(
    <>
      <TipLayer />
      {children}
    </>,
  )

const shown = () => screen.queryByRole('tooltip')?.textContent

describe('Tip', () => {
  it('opens on keyboard focus and keeps the link', () => {
    layered(
      <Tip tip="More detail">
        <a href="/x">Go</a>
      </Tip>,
    )
    focus(screen.getByRole('link', { name: 'Go' }))
    expect(shown()).toBe('More detail')
  })

  it('gives a picture name way to the outer tip that already says it', () => {
    vi.useFakeTimers()
    layered(
      <Tip tip="Jett on Haven">
        <a href="/x">
          <Tip tip={{ title: 'Jett', quiet: true }}>
            <span>icon</span>
          </Tip>
        </a>
      </Tip>,
    )
    fireEvent.pointerOver(screen.getByText('icon'))
    rest(300)
    expect(shown()).toBe('Jett on Haven')
  })

  it('skips the name of a picture that is already printed beside it', () => {
    layered(
      <p>
        <span>
          <Tip tip={{ title: 'Brimstone', quiet: true }}>
            <a href="/x">icon</a>
          </Tip>
        </span>
        Brimstone
      </p>,
    )
    focus(screen.getByRole('link', { name: 'icon' }))
    expect(shown()).toBeUndefined()
  })

  it('renders the child alone when there is no tip', () => {
    layered(
      <Tip tip={undefined}>
        <a href="/x">Go</a>
      </Tip>,
    )
    expect(screen.getByRole('link').hasAttribute('data-tip')).toBe(false)
  })
})
