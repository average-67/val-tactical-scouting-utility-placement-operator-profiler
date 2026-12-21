import { lazy, Suspense, useEffect, useRef, useState } from 'react'

const SiteFooter = lazy(() => import('./site-footer').then((m) => ({ default: m.SiteFooter })))

// The footer loads once the reader scrolls near the end of the page, not with the first paint.
export function LateFooter() {
  const spot = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState(false)
  useEffect(() => {
    const el = spot.current
    if (!el || show) return
    let near = false
    const open = () => {
      const root = document.documentElement
      if (near && (root.scrollTop > 0 || root.scrollHeight <= innerHeight + 1)) setShow(true)
    }
    const io = new IntersectionObserver(
      ([e]) => {
        near = e.isIntersecting
        open()
      },
      { rootMargin: '0px 0px 300px 0px' },
    )
    io.observe(el)
    addEventListener('scroll', open, { passive: true })
    return () => {
      io.disconnect()
      removeEventListener('scroll', open)
    }
  }, [show])
  return show ? (
    <Suspense fallback={null}>
      <div className="page-in">
        <SiteFooter />
      </div>
    </Suspense>
  ) : (
    <div ref={spot} aria-hidden className="h-px" />
  )
}
