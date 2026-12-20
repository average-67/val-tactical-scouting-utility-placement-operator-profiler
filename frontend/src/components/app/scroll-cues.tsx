import { ArrowUp, ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { scrollCues, type ScrollCues as Cues } from '@/lib/app/scroll-cues'
import { cn } from '@/lib/utils'

const CUE =
  'fixed z-20 size-11 rounded-full border border-border bg-card text-muted-foreground shadow-(--shadow-float) transition-[opacity,translate,visibility] duration-200 ease-out hover:text-foreground focus-visible:visible focus-visible:translate-y-0 focus-visible:opacity-100 motion-reduce:transition-none lg:size-9 print:hidden'
const HIDDEN = 'invisible translate-y-2 opacity-0'

const behavior = (): ScrollBehavior =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

const measure = () => {
  const root = document.documentElement
  return scrollCues(root.scrollTop, root.scrollHeight, root.clientHeight)
}

export function ScrollCues() {
  const [cues, setCues] = useState<Cues>({ more: false, away: false })

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const next = measure()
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
        aria-label="Scroll down"
        variant="ghost"
        size="icon"
        className={cn(
          CUE,
          'bottom-4 left-[calc(50%+126px)] -translate-x-1/2 max-lg:hidden',
          !cues.more && HIDDEN,
        )}
        onClick={() => scrollBy({ top: Math.round(innerHeight * 0.7), behavior: behavior() })}
      >
        <ChevronDown className="size-4" />
      </Button>
      <Button
        aria-label="Back to top"
        variant="ghost"
        size="icon"
        className={cn(CUE, 'right-4 bottom-4 lg:right-6 lg:bottom-6', !cues.away && HIDDEN)}
        onClick={toTop}
      >
        <ArrowUp className="size-5 lg:size-4" />
      </Button>
    </>
  )
}
