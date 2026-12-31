import { useEffect, useRef } from 'react'
import { holdPlace, isHeld } from '@/lib/app/motion/hold-place'

const TOP_BAR = 64

const inSight = (el: HTMLElement) => {
  const { top } = el.getBoundingClientRect()
  return top >= TOP_BAR && top <= window.innerHeight * 0.6
}

export function useArrival<T extends HTMLElement>(
  chosen: string | boolean | undefined,
  block: ScrollLogicalPosition = 'center',
) {
  const at = useRef<T>(null)
  const was = useRef(chosen)
  useEffect(() => {
    const pressedHere = was.current !== chosen
    was.current = chosen
    if (!chosen) return
    const show = () => {
      if (at.current && !inSight(at.current)) at.current.scrollIntoView({ block })
    }
    if (pressedHere) return show()
    let letGo: (() => void) | undefined
    const afterRouterScroll = setTimeout(() => {
      if (window.scrollY === 0 && !isHeld()) letGo = holdPlace(show)
    })
    return () => {
      clearTimeout(afterRouterScroll)
      letGo?.()
    }
  }, [chosen, block])
  return at
}
