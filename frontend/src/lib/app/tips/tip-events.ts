import {
  inOneTile,
  isCover,
  pickTip,
  tipAt,
  type Tipped,
  underPointer,
} from '@/lib/app/tips/tip-target'
import type { Point } from '@/lib/app/tips/tip-place'
import { type TipData, tipWords } from '@/lib/stats/tip'

export const OPEN_DELAY_MS = 300
const WARM_DELAY_MS = 60
const WARM_FOR_MS = 250
const CLOSE_DELAY_MS = 100
const TILE_DELAY_MS = 300
const HOLD_MS = 350
const TOUCH_SLOP = 10
const ACTION = 'a[href], button, input, select, textarea, label, summary, [role="button"]'
const OFF = ':disabled, [aria-disabled="true"]'
const PRESS = ['Enter', ' ']
const BUBBLE = '[role="tooltip"]'
export const WORDS_ID = 'tip-words'

export const TipBy = { mouse: 'mouse', keyboard: 'keyboard', touch: 'touch' } as const
export type TipBy = (typeof TipBy)[keyof typeof TipBy]

export type OpenTip = {
  at: Tipped
  tip: TipData
  by: TipBy
  warm: boolean
  point?: Point
  focus?: Element
}

type Listener = [EventTarget, string, (e: never) => void]

const bare = (text: string) =>
  ` ${text
    .replace(/[\s.]+/g, ' ')
    .trim()
    .toLowerCase()} `

const acts = (target: Element) => target.closest(ACTION)?.matches(OFF) === false

const inBubble = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest(BUBBLE)

function describer(words: HTMLElement) {
  let on: Element | undefined
  const ids = (el: Element) => el.getAttribute('aria-describedby')?.split(' ') ?? []
  const clear = () => {
    if (!on) return
    const left = ids(on).filter((id) => id && id !== WORDS_ID)
    if (left.length) on.setAttribute('aria-describedby', left.join(' '))
    else on.removeAttribute('aria-describedby')
    on = undefined
  }
  const add = (el: Element, tip: TipData) => {
    clear()
    const said = tipWords(tip)
    if (bare(el.getAttribute('aria-label') ?? el.textContent ?? '').includes(bare(said))) return
    words.textContent = said
    on = el
    el.setAttribute('aria-describedby', [...ids(el), WORDS_ID].join(' '))
  }
  return { add, clear }
}

function control(onChange: (open?: OpenTip) => void, words: HTMLElement) {
  const described = describer(words)
  let open: OpenTip | undefined
  let text: string | undefined
  let pending: Tipped | undefined
  let opening = 0
  let closing = 0
  let closedAt = -WARM_FOR_MS
  const state = { point: { x: 0, y: 0 }, muted: null as Element | null }
  const textOf = (at: Tipped) => at.dataset.tip ?? at.dataset.count
  const warm = () => !!open || Date.now() - closedAt < WARM_FOR_MS
  const hold = () => {
    window.clearTimeout(opening)
    window.clearTimeout(closing)
    pending = undefined
    closing = 0
  }
  const set = (next: OpenTip) => {
    open = next
    text = textOf(next.at)
    onChange(next)
  }
  const watch = new MutationObserver(() => {
    if (!open || (open.at.isConnected && textOf(open.at) === text)) return
    const tip = open.at.isConnected ? tipAt(open.at, open.by === TipBy.keyboard) : undefined
    if (!tip) return close()
    set({ ...open, tip, warm: true })
    if (open.focus) described.add(open.focus, tip)
  })
  function close() {
    hold()
    described.clear()
    watch.disconnect()
    if (!open) return
    closedAt = Date.now()
    open = undefined
    onChange(undefined)
  }
  function show(at: Tipped, by: TipBy, focus?: Element) {
    const tip = tipAt(at, by === TipBy.keyboard)
    const soon = warm()
    hold()
    described.clear()
    if (!at.isConnected || !tip) return close()
    watch.observe(document.body, {
      subtree: true,
      childList: true,
      attributeFilter: ['data-tip', 'data-count'],
    })
    const point = by === TipBy.mouse ? { ...state.point } : undefined
    set({ at, tip, by, warm: soon, point, focus })
    if (focus) described.add(focus, tip)
  }
  const leave = (to?: EventTarget | null) => {
    window.clearTimeout(opening)
    pending = undefined
    if (open?.by !== TipBy.mouse || closing) return
    const near = to instanceof Element && inOneTile(open.at, to)
    closing = window.setTimeout(close, near ? TILE_DELAY_MS : CLOSE_DELAY_MS)
  }
  const plan = (at: Tipped) => {
    if (at === pending) return
    leave()
    pending = at
    opening = window.setTimeout(() => show(at, TipBy.mouse), warm() ? WARM_DELAY_MS : OPEN_DELAY_MS)
  }
  return {
    state,
    show,
    close,
    hold,
    leave,
    plan,
    open: () => open,
    pending: () => pending,
    shut: (at: Element | null) => {
      state.muted = at
      close()
    },
    replace: () => open && set({ ...open, warm: true }),
  }
}

type Control = ReturnType<typeof control>

function mouse(tips: Control): Listener[] {
  const { state } = tips
  const at = (e: PointerEvent) => (state.point = { x: e.clientX, y: e.clientY })
  const over = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || e.buttons) return
    at(e)
    if (inBubble(e.target)) return tips.hold()
    const target = pickTip(underPointer(e))
    if (target !== state.muted) state.muted = null
    if (!target) return tips.leave(e.target)
    if (target === tips.open()?.at) return tips.hold()
    if (target !== state.muted) tips.plan(target)
  }
  const move = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    at(e)
    if (isCover(e.target)) over(e)
  }
  const out = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || e.target !== document.documentElement) return
    state.muted = null
    tips.leave()
  }
  const press = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    tips.shut(inBubble(e.target) ? (tips.open()?.at ?? null) : pickTip(underPointer(e)))
  }
  return [
    [document, 'pointerover', over],
    [document, 'pointermove', move],
    [document, 'pointerdown', press],
    [document.documentElement, 'pointerleave', out],
  ]
}

type Touch = { x: number; y: number; at: Tipped | null; action: boolean; held: boolean }

function touch(tips: Control) {
  let start: Touch | undefined
  let timer = 0
  let drop = false
  const stop = () => {
    window.clearTimeout(timer)
    start = undefined
  }
  const down = (e: PointerEvent) => {
    drop = false
    if (e.pointerType !== 'touch') return
    stop()
    if (inBubble(e.target)) return
    const at = pickTip(underPointer(e))
    const action = acts(e.target as Element)
    const now: Touch = { x: e.clientX, y: e.clientY, at, action, held: false }
    start = now
    if (!at || !action) return
    timer = window.setTimeout(() => {
      now.held = drop = true
      tips.show(at, TipBy.touch)
    }, HOLD_MS)
  }
  const move = (e: PointerEvent) => {
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > TOUCH_SLOP) stop()
  }
  const up = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' || !start) return
    const { at, action, held } = start
    stop()
    if (held) return
    if (at && !action && at !== tips.open()?.at) tips.show(at, TipBy.touch)
    else tips.close()
  }
  const click = (e: Event) => {
    const onBubble = inBubble(e.target)
    if (!drop && !onBubble) return
    drop = false
    e.preventDefault()
    e.stopPropagation()
    if (onBubble) tips.close()
  }
  const menu = (e: Event) => (drop || (start?.at && start.action)) && e.preventDefault()
  const listeners: Listener[] = [
    [document, 'pointerdown', down],
    [document, 'pointermove', move],
    [document, 'pointercancel', stop],
    [document, 'pointerup', up],
    [document, 'keydown', () => (drop = false)],
    [window, 'click', click],
    [window, 'contextmenu', menu],
  ]
  return { listeners, stop }
}

function page(tips: Control): Listener[] {
  const { state } = tips
  const leave = () => {
    if (tips.open()?.by === TipBy.keyboard) tips.close()
  }
  const focus = (e: FocusEvent) => {
    const focused = e.target as Element
    if (inBubble(focused)) return
    const at = focused.matches(':focus-visible') ? pickTip(focused) : null
    if (!at || at === state.muted) return leave()
    tips.show(at, TipBy.keyboard, focused)
  }
  const blur = (e: FocusEvent) => {
    const left = e.target as Element
    const to = e.relatedTarget as Element | null
    const around = left.contains(state.muted) && !left.contains(to)
    if (state.muted?.contains(left) || around) state.muted = null
    if (!to) leave()
  }
  const key = (e: KeyboardEvent) => {
    const open = tips.open()
    const presses = PRESS.includes(e.key) && acts(e.target as Element)
    if (presses && open?.by === TipBy.keyboard) return tips.shut(open.at)
    if (e.key !== 'Escape') return
    if (!open) return tips.hold()
    e.preventDefault()
    e.stopPropagation()
    tips.shut(open.at)
  }
  const scroll = (e: Event) => {
    const holds = (el: Element) => e.target === document || (e.target as Node).contains(el)
    const open = tips.open()
    const pending = tips.pending()
    if (open && holds(open.at)) {
      if (open.by === TipBy.keyboard) tips.replace()
      else tips.shut(open.at)
    } else if (pending && holds(pending)) {
      state.muted = pending
      tips.hold()
    }
  }
  return [
    [document, 'focusin', focus],
    [document, 'focusout', blur],
    [window, 'keydown', key],
    [window, 'scroll', scroll],
    [window, 'resize', tips.close],
  ]
}

export function listenTips(onChange: (open?: OpenTip) => void, words: HTMLElement) {
  const tips = control(onChange, words)
  const finger = touch(tips)
  const listeners = [...mouse(tips), ...finger.listeners, ...page(tips)]
  for (const [on, type, handle] of listeners)
    on.addEventListener(type, handle as EventListener, true)
  return () => {
    for (const [on, type, handle] of listeners)
      on.removeEventListener(type, handle as EventListener, true)
    finger.stop()
    tips.close()
  }
}
