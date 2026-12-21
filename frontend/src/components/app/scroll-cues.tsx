import { ArrowUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { scrollCues, type ScrollCues as Cues } from '@/lib/app/scroll-cues'
import { cn } from '@/lib/utils'
import { stillMotion } from '@/lib/app/motion'

const CUE =
  'fixed z-20 inline-flex h-11 items-center gap-2 overflow-hidden rounded-md border border-border bg-card px-3 font-mono text-caption text-muted-foreground shadow-(--shadow-float) transition-[opacity,translate,visibility] duration-200 ease-out hover:border-brand hover:text-foreground focus-visible:visible focus-visible:translate-y-0 focus-visible:opacity-100 motion-reduce:transition-none lg:h-9 print:hidden'
const HIDDEN = 'invisible translate-y-2 opacity-0'

const behavior = (): ScrollBehavior => (stillMotion() ? 'auto' : 'smooth')

const measure = () => {
  const root = document.documentElement
  return scrollCues(root.scrollTop, root.scrollHeight, root.clientHeight)
}

export function ScrollCues() {
  const [cues, setCues] = useState<Cues>({ more: false, away: false })
  const read = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const next = measure()
      // how far down the page is, shown on the button without a re-render
      const root = document.documentElement
      const p = Math.round(
        (100 * root.scrollTop) / Math.max(1, root.scrollHeight - root.clientHeight),
      )
      if (read.current) read.current.textContent = `${p}%`
      bar.current?.style.setProperty('width', `${p}%`)
      setCues((now) => (now.more === next.more && now.away === next.away ? now : next))
    }
    const queue = () => {
      frame ||= requestAnimationFrame(update)
    }
    const sizes = new ResizeObserver(queue)
    sizes.observe(document.body)
    addEventListener('scroll', queue, { passive: true })
    addEventListener('resize', queue)
    update()
    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      removeEventListener('scroll', queue)
      removeEventListener('resize', queue)
    }
  }, [])

  const toTop = () => {
    scrollTo({ top: 0, behavior: behavior() })
    const heading = document.querySelector<HTMLElement>('main h1')
    if (!heading) return
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }

  return (
    <>
      <Button
        aria-label="Back to top"
        variant="ghost"
        className={cn(CUE, 'right-4 bottom-4 lg:right-6 lg:bottom-6', !cues.away && HIDDEN)}
        onClick={toTop}
      >
        <ArrowUp aria-hidden className="size-4" />
        <span ref={read} aria-hidden className="min-w-[4ch] text-right tabular-nums" />
        <span ref={bar} aria-hidden className="absolute bottom-0 left-0 h-0.5 bg-brand" />
      </Button>
    </>
  )
}
