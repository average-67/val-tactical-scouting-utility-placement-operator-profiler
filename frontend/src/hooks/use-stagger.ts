import { useLayoutEffect, useRef } from 'react'

export const STAGGERED = ':is(.dot-in, .wipe-in):not(.pop-in *)'
export const STEP_MS = 40

export function useStagger<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const start = useRef(0)
  useLayoutEffect(() => {
    const now = performance.now()
    start.current ||= now
    const behind = (now - start.current) / STEP_MS
    ref.current?.querySelectorAll<HTMLElement>(STAGGERED).forEach((el, i) => {
      if (!el.style.getPropertyValue('--d'))
        el.style.setProperty('--d', String(Math.max(0, i - behind)))
    })
  })
  return ref
}
