import { useLayoutEffect, useRef } from 'react'

export function useActiveMark(key: unknown) {
  const list = useRef<HTMLElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)
  useLayoutEffect(() => {
    const root = list.current
    const m = mark.current
    if (!root || !m) return
    const place = () => {
      const at = root.querySelector<HTMLElement>('[aria-current="page"]')
      m.hidden = !at
      if (!at) return
      const first = !placed.current
      if (first) m.style.transition = 'none'
      m.style.translate = `0 ${at.offsetTop}px`
      m.style.height = `${at.offsetHeight}px`
      if (first) {
        void m.offsetHeight
        m.style.transition = ''
        placed.current = true
      }
    }
    place()
    const watch = new ResizeObserver(place)
    watch.observe(root)
    return () => watch.disconnect()
  }, [key])
  return { list, mark }
}
