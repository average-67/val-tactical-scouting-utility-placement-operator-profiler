import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { pageThumb } from '@/lib/app/motion/page-thumb'

const page = () => {
  const root = document.documentElement
  return pageThumb(root.scrollTop, root.scrollHeight, root.clientHeight)
}

export function PageScrollbar() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const thumb = ref.current
    if (!thumb) return
    let frame = 0
    const place = () => {
      frame = 0
      const box = page()
      thumb.hidden = !box
      if (!box) return
      thumb.style.height = `${box.height}px`
      thumb.style.transform = `translateY(${box.top}px)`
    }
    const queue = () => {
      frame ||= requestAnimationFrame(place)
    }
    const sizes = new ResizeObserver(queue)
    sizes.observe(document.body)
    addEventListener('scroll', queue, { passive: true })
    addEventListener('resize', queue)
    place()
    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      removeEventListener('scroll', queue)
      removeEventListener('resize', queue)
    }
  }, [])

  const drag = (down: ReactPointerEvent<HTMLDivElement>) => {
    const box = page()
    if (!box || down.button !== 0) return
    down.preventDefault()
    const thumb = down.currentTarget
    const startY = down.clientY
    const startTop = document.documentElement.scrollTop
    const move = (e: PointerEvent) =>
      scrollTo({ top: startTop + (e.clientY - startY) * box.ratio, behavior: 'instant' })
    thumb.setPointerCapture(down.pointerId)
    thumb.addEventListener('pointermove', move)
    thumb.addEventListener(
      'lostpointercapture',
      () => thumb.removeEventListener('pointermove', move),
      {
        once: true,
      },
    )
  }

  return (
    <div
      ref={ref}
      aria-hidden
      onPointerDown={drag}
      className="fixed top-0 right-0 z-40 hidden w-3 cursor-grab rounded-[0.3125rem] bg-scroll bg-clip-content px-1 py-0.75 transition-[background-color,padding] duration-(--dur) hover:bg-brand hover:px-0.75 active:cursor-grabbing active:bg-brand active:px-0.75 pointer-fine:block print:hidden!"
    />
  )
}
