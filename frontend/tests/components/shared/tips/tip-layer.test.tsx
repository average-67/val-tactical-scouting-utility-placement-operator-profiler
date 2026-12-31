import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { TipLayer } from '@/components/shared/tips/tip-layer'
import { tipOn } from '@/lib/app/tips/tips'
import { sumCard, valueCard } from '@/lib/stats/tip-cards'
import { ChartKind } from '@/lib/stats/tip'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const layered = (children: ReactNode) =>
  render(
    <>
      <TipLayer />
      <p>outside</p>
      {children}
    </>,
  )

const rest = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
const shown = () => screen.queryByRole('tooltip')?.textContent

type Given = { pointerType?: string; clientX?: number; clientY?: number; buttons?: number }

const send = (el: Element, type: string, { pointerType, ...init }: Given = {}) => {
  const event = new MouseEvent(type, {
    bubbles: type !== 'pointerleave',
    cancelable: true,
    ...init,
  })
  act(() => void fireEvent(el, Object.assign(event, { pointerType })))
}

const hover = (el: Element, wait = 400) => {
  send(el, 'pointerover')
  rest(wait)
}

const tap = (el: Element) => {
  send(el, 'pointerdown', { pointerType: 'touch' })
  send(el, 'pointerup', { pointerType: 'touch' })
}

const focus = (el: Element) => {
  const matches = el.matches.bind(el)
  vi.spyOn(el, 'matches').mockImplementation(
    (asked) => asked === ':focus-visible' || matches(asked),
  )
  act(() => void fireEvent.focusIn(el))
}

const escape = (el: Element = document.body) => {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  act(() => void el.dispatchEvent(event))
  return event.defaultPrevented
}

const two = (
  <>
    <p data-tip="Row one">one</p>
    <p data-tip="Eclipse">
      <span>two</span>
    </p>
  </>
)

it('opens after 300 ms, at once again when warm, and closes 100 ms after the pointer left', () => {
  layered(two)
  hover(screen.getByText('one'), 299)
  expect(shown()).toBeUndefined()
  rest(1)
  expect(shown()).toBe('Row one')
  hover(screen.getByText('two'), 60)
  expect(shown()).toBe('Eclipse')
  expect(screen.getByRole('tooltip').dataset.warm).toBe('true')
  hover(screen.getByText('outside'), 99)
  expect(shown()).toBeDefined()
  rest(1)
  expect(shown()).toBeUndefined()
})

it('stays open while the pointer is on the bubble, and closes on a press on it', () => {
  layered(two)
  hover(screen.getByText('one'))
  hover(screen.getByText('outside'), 50)
  hover(screen.getByRole('tooltip').firstElementChild!)
  expect(shown()).toBe('Row one')
  send(screen.getByRole('tooltip'), 'pointerdown')
  expect(shown()).toBeUndefined()
})

it('glides from mark to mark of one graph, and starts anew in another', () => {
  layered(
    <>
      <ul>
        <li data-tip="Round 1">first</li>
        <li data-tip="Round 2">second</li>
      </ul>
      <section className="tile">
        <b data-tip="Attack">attack</b>
        <div>
          <b data-tip="Defence">defence</b>
        </div>
      </section>
    </>,
  )
  const glides = (text: string) => {
    hover(screen.getByText(text))
    return screen.getByRole('tooltip').hasAttribute('data-glide')
  }
  expect(['first', 'second', 'attack', 'defence', 'first'].map(glides)).toEqual([
    false,
    true,
    false,
    true,
    false,
  ])
})

it('waits longer over a gap inside the tile it is on', () => {
  layered(
    <section className="tile">
      <b data-tip="Attack">attack</b>
      <i>gap</i>
    </section>,
  )
  hover(screen.getByText('attack'))
  hover(screen.getByText('gap'), 299)
  expect(shown()).toBe('Attack')
  rest(1)
  expect(shown()).toBeUndefined()
})

it('keeps the bubble while the focus goes from one mark to the next', () => {
  layered(
    <ul>
      <li tabIndex={0} data-tip="Round 1">
        first
      </li>
      <li tabIndex={0} data-tip="Round 2">
        second
      </li>
      <li tabIndex={0}>plain</li>
    </ul>,
  )
  const [first, second, plain] = ['first', 'second', 'plain'].map((t) => screen.getByText(t))
  focus(first!)
  const bubble = screen.getByRole('tooltip')
  act(() => void fireEvent.focusOut(first!, { relatedTarget: second }))
  focus(second!)
  expect(screen.getByRole('tooltip')).toBe(bubble)
  expect(shown()).toBe('Round 2')
  act(() => void fireEvent.focusOut(second!, { relatedTarget: plain }))
  focus(plain!)
  expect(shown()).toBeUndefined()
})

it('opens nothing while a mouse button is down', () => {
  layered(two)
  send(screen.getByText('one'), 'pointerover', { buttons: 1 })
  rest(400)
  expect(shown()).toBeUndefined()
})

it('closes on a scroll and stays shut until the pointer has left', () => {
  layered(two)
  const one = screen.getByText('one')
  hover(one)
  act(() => void fireEvent.scroll(document))
  expect(shown()).toBeUndefined()
  hover(one)
  expect(shown()).toBeUndefined()
  hover(screen.getByText('outside'))
  hover(one)
  expect(shown()).toBe('Row one')
})

it('follows its target: a new text shows, a removed target closes', async () => {
  layered(two)
  const one = document.body.appendChild(document.createElement('p'))
  one.dataset.tip = 'Row one'
  hover(one)
  await act(async () => one.setAttribute('data-tip', 'Row 1'))
  expect(shown()).toBe('Row 1')
  await act(async () => one.remove())
  expect(shown()).toBeUndefined()
})

it('opens on keyboard focus at once and adds its words to the description', () => {
  layered(
    <div data-tip="Eclipse, 12/52 games">
      <button type="button" aria-describedby="drag">
        Pick
      </button>
    </div>,
  )
  const button = screen.getByRole('button')
  focus(button)
  expect(shown()).toBe('Eclipse, 12/52 games')
  expect(button.getAttribute('aria-describedby')).toBe('drag tip-words')
  expect(document.getElementById('tip-words')!.textContent).toBe('Eclipse, 12/52 games')
  act(() => void fireEvent.scroll(document))
  expect(shown()).toBe('Eclipse, 12/52 games')
  act(() => void fireEvent.focusOut(button))
  expect(shown()).toBeUndefined()
  expect(button.getAttribute('aria-describedby')).toBe('drag')
})

it('shows at its place when the focus comes before a menu is on the screen', () => {
  layered(two)
  const row = screen.getByText('one')
  const place = vi.spyOn(row, 'getBoundingClientRect')
  place.mockReturnValue(new DOMRect(0, -200, 40, 20))
  focus(row)
  expect(screen.getByRole('tooltip', { hidden: true }).style.visibility).toBe('hidden')
  place.mockReturnValue(new DOMRect(0, 200, 40, 20))
  rest(20)
  expect(screen.getByRole('tooltip').style.visibility).toBe('')
})

it('does not describe an element with words of its own name', () => {
  layered(
    <>
      <button type="button" data-tip="Smaller" aria-label="Smaller">
        -
      </button>
      <button type="button" data-tip="2 games">
        Vi, 12 games
      </button>
      <button type="button" data-tip="12 games">
        Vi, 12 games.
      </button>
    </>,
  )
  const [named, close, counted] = screen.getAllByRole('button')
  focus(named!)
  expect(shown()).toBe('Smaller')
  expect(named!.hasAttribute('aria-describedby')).toBe(false)
  focus(close!)
  expect(close!.hasAttribute('aria-describedby')).toBe(true)
  focus(counted!)
  expect(counted!.hasAttribute('aria-describedby')).toBe(false)
})

it('closes when a key presses its button, so a drag hears the first Escape', () => {
  layered(
    <>
      <button data-tip="Drag Icebox">grip</button>
      <button data-tip="Nothing to undo" aria-disabled="true">
        undo
      </button>
    </>,
  )
  const [grip, undo] = screen.getAllByRole('button')
  focus(grip!)
  expect(shown()).toBe('Drag Icebox')
  act(() => void fireEvent.keyDown(grip!, { key: ' ' }))
  expect(shown()).toBeUndefined()
  expect(escape(grip)).toBe(false)
  focus(undo!)
  act(() => void fireEvent.keyDown(undo!, { key: 'Enter' }))
  expect(shown()).toBe('Nothing to undo')
})

it('comes back on the next focus after a key has pressed the link around it', () => {
  layered(
    <a href="/x" className="go-picture">
      <span data-tip="Paranoia">icon</span>
    </a>,
  )
  const link = screen.getByRole('link')
  focus(link)
  expect(shown()).toBe('Paranoia')
  act(() => void fireEvent.keyDown(link, { key: 'Enter' }))
  expect(shown()).toBeUndefined()
  act(() => void fireEvent.focusOut(link))
  act(() => void fireEvent.focusIn(link))
  expect(shown()).toBe('Paranoia')
})

it('takes Escape once for the bubble, and leaves the next one to what is below', () => {
  layered(two)
  const below = vi.fn()
  document.addEventListener('keydown', below)
  hover(screen.getByText('one'))
  expect(escape()).toBe(true)
  expect(shown()).toBeUndefined()
  expect(below).not.toHaveBeenCalled()
  expect(escape()).toBe(false)
  expect(below).toHaveBeenCalledOnce()
  document.removeEventListener('keydown', below)
})

it('opens on a tap on a plain thing, and closes on the same again or elsewhere', () => {
  layered(two)
  const one = screen.getByText('one')
  tap(one)
  expect(shown()).toBe('Row one')
  send(document.documentElement, 'pointerleave', { pointerType: 'touch' })
  act(() => void fireEvent.focusOut(one))
  rest(500)
  expect(shown()).toBe('Row one')
  tap(one)
  expect(shown()).toBeUndefined()
  tap(one)
  tap(screen.getByText('outside'))
  expect(shown()).toBeUndefined()
})

it('does not take a swipe for a tap', () => {
  layered(two)
  const one = screen.getByText('one')
  send(one, 'pointerdown', { pointerType: 'touch' })
  send(one, 'pointermove', { pointerType: 'touch', clientY: 20 })
  send(one, 'pointerup', { pointerType: 'touch', clientY: 20 })
  expect(shown()).toBeUndefined()
})

it('lets a tap on a link do its job, and opens on a hold that drops the click', () => {
  const clicked = vi.fn()
  layered(
    <a href="#x" data-tip="To the map" onClick={clicked}>
      Haven
    </a>,
  )
  const link = screen.getByRole('link')
  tap(link)
  act(() => void fireEvent.click(link))
  expect(shown()).toBeUndefined()
  expect(clicked).toHaveBeenCalledTimes(1)
  send(link, 'pointerdown', { pointerType: 'touch' })
  rest(350)
  expect(shown()).toBe('To the map')
  send(link, 'pointerup', { pointerType: 'touch' })
  act(() => void fireEvent.click(link))
  expect(clicked).toHaveBeenCalledTimes(1)
  expect(shown()).toBe('To the map')
  tap(link)
  expect(shown()).toBeUndefined()
})

it('opens on a tap on a control that is off', () => {
  layered(
    <button type="button" aria-disabled data-tip="Pick a map first">
      Save
    </button>,
  )
  tap(screen.getByRole('button'))
  expect(shown()).toBe('Pick a map first')
})

it('takes the colours of the frame and draws into an open dialog', () => {
  document.documentElement.dataset.game = 'val'
  layered(
    <>
      <p data-tip="game">game</p>
      <div data-tip-theme="neutral">
        <p data-tip="frame">frame</p>
      </div>
      <dialog open>
        <p data-tip="inside">inside</p>
      </dialog>
    </>,
  )
  hover(screen.getByText('game'))
  expect(screen.getByRole('tooltip').dataset.tipTheme).toBe('val')
  hover(screen.getByText('frame'))
  expect(screen.getByRole('tooltip').dataset.tipTheme).toBe('neutral')
  hover(screen.getByText('inside'))
  expect(screen.getByRole('tooltip').closest('dialog')).not.toBeNull()
  delete document.documentElement.dataset.game
})

it('draws a card from what `tipOn` kept', () => {
  layered(
    <p
      {...tipOn({
        title: 'Retakes',
        value: '44%',
        count: '3/5 rounds',
        few: true,
        unit: 'rounds',
        league: { value: '38%' },
      })}
    >
      card
    </p>,
  )
  hover(screen.getByText('card'))
  expect(shown()).toBe('Retakes44%38%3/5 roundsFewer than 8 rounds')
})

it('closes over a place that prints all its card has to say', () => {
  layered(
    <>
      <p data-tip="Row one">one</p>
      <p {...tipOn({ title: 'Gold', value: '320' })}>Gold 320</p>
    </>,
  )
  hover(screen.getByText('one'))
  expect(shown()).toBe('Row one')
  hover(screen.getByText('Gold 320'))
  expect(shown()).toBeUndefined()
})

it('puts a trophy for the league and a short name for another side', () => {
  layered(
    <>
      <p data-tip="45 maps, the league 1,938 maps">samples</p>
      <p {...tipOn(valueCard('Gold', 320, { league: 200, against: 'the role' }))}>role</p>
    </>,
  )
  hover(screen.getByText('samples'))
  expect(shown()).toBe('45 maps, 1,938 maps')
  expect(screen.getByRole('tooltip').querySelectorAll('svg')).toHaveLength(1)
  hover(screen.getByText('role'))
  expect(shown()).toBe('Gold320Role 200')
})

it('draws the parts beside their ring, other rows under them, and a total last', () => {
  const parts = [
    { name: 'Rifle', value: '60%', size: 6 },
    { name: 'Pistol', value: '40%', size: 4 },
  ]
  layered(
    <>
      <p
        {...tipOn({
          title: 'Guns',
          chart: { kind: ChartKind.donut, parts },
          rows: [{ name: 'League', value: '55%' }],
        })}
      >
        ring
      </p>
      <p {...tipOn(sumCard('Uses', [{ name: 'Smoke', value: '5' }], { value: '5' }))}>sum</p>
    </>,
  )
  hover(screen.getByText('ring'))
  expect(shown()).toBe('GunsRifle60%Pistol40%League55%')
  expect(screen.getByText('Rifle').closest('.grid')!.textContent).toBe('Rifle60%Pistol40%')
  hover(screen.getByText('sum'))
  expect(shown()).toBe('UsesSmoke5Total5')
})

it('stays shut after a press that takes the focus from somewhere else', () => {
  layered(
    <>
      <input aria-label="name" />
      <button type="button" data-tip="Smaller">
        <span>icon</span>
      </button>
    </>,
  )
  const button = screen.getByRole('button')
  hover(button)
  send(button, 'pointerdown')
  act(() => void fireEvent.focusOut(screen.getByRole('textbox')))
  hover(screen.getByText('icon'))
  expect(shown()).toBeUndefined()
})

it('stays shut after a click that takes the focus from the page around the tile', () => {
  layered(
    <main tabIndex={-1}>
      <a href="/x" data-tip="To the map">
        map
      </a>
    </main>,
  )
  const link = screen.getByRole('link')
  hover(link)
  expect(shown()).toBe('To the map')
  send(link, 'pointerdown')
  act(() => void fireEvent.focusOut(screen.getByRole('main'), { relatedTarget: link }))
  hover(link)
  expect(shown()).toBeUndefined()
})

it('stands clear of the focused name when its target fills the window', () => {
  layered(
    <section data-tip="Row one">
      <a href="/x">name</a>
    </section>,
  )
  const link = screen.getByRole('link')
  const whole = new DOMRect(0, 0, 300, window.innerHeight)
  vi.spyOn(link.parentElement!, 'getBoundingClientRect').mockReturnValue(whole)
  vi.spyOn(link, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 200, 100, 20))
  const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100)
  focus(link)
  expect(screen.getByRole('tooltip').style.translate).toMatch(/ 192px$/)
  height.mockRestore()
})

it('gives a line of one point no names under it', () => {
  const points = [{ name: 'Round 1', value: 5, text: '5' }]
  layered(<p {...tipOn({ title: 'Gold', chart: { kind: ChartKind.line, points, at: 0 } })}>line</p>)
  hover(screen.getByText('line'))
  expect(shown()).toBe('Gold')
})

it('gives a screen reader the new words of a focused control', async () => {
  layered(
    <button type="button" aria-label="Whole row: Maps" data-tip="Whole row">
      x
    </button>,
  )
  const button = screen.getByRole('button')
  focus(button)
  button.setAttribute('aria-label', 'Smaller: Maps')
  button.dataset.tip = 'Smaller'
  await act(async () => {})
  expect(document.getElementById('tip-words')!.textContent).toBe('Smaller')
})

it('keeps a tap on the bubble off what lies under it', () => {
  layered(two)
  tap(screen.getByText('one'))
  const bubble = screen.getByRole('tooltip')
  send(bubble, 'pointerdown', { pointerType: 'touch' })
  send(bubble, 'pointerup', { pointerType: 'touch' })
  expect(shown()).toBe('Row one')
  const click = new MouseEvent('click', { bubbles: true, cancelable: true })
  act(() => void bubble.dispatchEvent(click))
  expect(click.defaultPrevented).toBe(true)
  expect(shown()).toBeUndefined()
})

it('drops a hold that is under way when the layer goes', () => {
  const { rerender } = render(
    <>
      <TipLayer />
      <a href="/x" data-tip="To the map">
        map
      </a>
    </>,
  )
  send(screen.getByRole('link'), 'pointerdown', { pointerType: 'touch' })
  const watched = vi.spyOn(MutationObserver.prototype, 'observe')
  rerender(<a href="/x">map</a>)
  rest(400)
  expect(watched).not.toHaveBeenCalled()
  watched.mockRestore()
})
