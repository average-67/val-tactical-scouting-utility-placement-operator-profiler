import { type RefObject, useEffect, useState } from 'react'

export function useStuck(ref: RefObject<HTMLElement | null>) {
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let io: IntersectionObserver | undefined
    const watch = () => {
      io?.disconnect()
      const top = parseFloat(getComputedStyle(el).top) || 0
      io = new IntersectionObserver(
        ([e]) => setStuck(e.intersectionRatio < 1 && e.boundingClientRect.top <= top + 1),
        { rootMargin: `-${top + 1}px 0px 0px 0px`, threshold: [1] },
      )
      io.observe(el)
    }
    watch()
    addEventListener('resize', watch)
    return () => {
      io?.disconnect()
      removeEventListener('resize', watch)
    }
  }, [ref])
  return stuck
}
