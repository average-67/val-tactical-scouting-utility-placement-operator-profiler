import { useEffect, useRef } from 'react'

const DURATION = 1600
const GAP = 8
const NAMES: Record<string, string> = { ' ': '␣', Enter: '↵', Backspace: '⌫', Tab: '⇥', Escape: 'esc', Shift: '⇧', Meta: '⌘', Control: 'ctrl', Alt: 'alt', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' }

const MOVING: Keyframe[] = [
  { transform: 'translateX(0) scale(.5)', opacity: 0 },
  { transform: 'translateX(0) scale(1.08)', opacity: 1, offset: 0.08 },
  { transform: 'translateX(-14px) scale(1)', opacity: 1, offset: 0.18 },
  { transform: 'translateX(-60px)', opacity: 0.9, offset: 0.6 },
  { transform: 'translateX(-150px) scale(.96)', opacity: 0 },
]
const STILL: Keyframe[] = [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]

export function KeyCast() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = ref.current
    if (!root) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let live: { wrap: HTMLDivElement; off: number }[] = []
    const key = (e: KeyboardEvent) => {
      if (e.repeat || (e.target instanceof HTMLInputElement && e.target.type === 'password')) return
      const wrap = document.createElement('div')
      const cap = document.createElement('div')
      wrap.className = 'absolute right-0 bottom-0 transition-transform duration-[180ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none'
      cap.className = 'flex h-10 min-w-10 items-center justify-center rounded-lg border border-b-[3px] border-border bg-card px-2.5 font-label text-[18px] leading-none font-medium whitespace-nowrap text-foreground'
      cap.textContent = NAMES[e.key] ?? e.key
      wrap.append(cap)
      root.append(wrap)
      const push = wrap.offsetWidth + GAP
      for (const it of live) {
        it.off += push
        it.wrap.style.transform = `translateX(${-it.off}px)`
      }
      const item = { wrap, off: 0 }
      live.push(item)
      cap.animate(still.matches ? STILL : MOVING, { duration: DURATION, fill: 'forwards' }).onfinish = () => {
        wrap.remove()
        live = live.filter((x) => x !== item)
      }
    }
    addEventListener('keydown', key)
    return () => {
      removeEventListener('keydown', key)
      root.replaceChildren()
      live = []
    }
  }, [])

  return <div ref={ref} data-keycast aria-hidden className="pointer-events-none fixed right-6 bottom-6 z-50 print:hidden" />
}
