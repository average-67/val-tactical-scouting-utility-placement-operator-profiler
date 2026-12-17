import { useLayoutEffect, useRef } from 'react'

export const STAGGERED = ':is(.dot-in, .wipe-in):not(.pop-in *)'
export const STEP_MS = 240
const STAGGER_NAMES = new Set(['dot-in', 'dot-fill', 'wipe-in'])

type Turn = { mount: number; slot: number }

export function useStagger<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const turns = useRef(new WeakMap<HTMLElement, Turn>())
  useLayoutEffect(() => {
    const now = performance.now()
    const items = [...(ref.current?.querySelectorAll<HTMLElement>(STAGGERED) ?? [])]
    let free = now
    for (const el of items) {
      const t = turns.current.get(el)
      if (t && t.slot <= now) free = Math.max(free, t.slot + STEP_MS)
    }
    const waiting: [HTMLElement, Turn][] = []
    for (const el of items) {
      const t = turns.current.get(el) ?? { mount: now, slot: Infinity }
      if (t.slot <= now) continue
      t.slot = free
      free += STEP_MS
      turns.current.set(el, t)
      el.style.setProperty('--d', String(Math.round(t.slot - t.mount) / STEP_MS))
      waiting.push([el, t])
    }
    if (waiting.length === 0) return
    requestAnimationFrame(() => {
      for (const [el, t] of waiting)
        el.getAnimations?.().forEach((anim) => {
          if (anim instanceof CSSAnimation && STAGGER_NAMES.has(anim.animationName))
            anim.startTime = t.mount
        })
    })
  })
  return ref
}
