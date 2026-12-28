import { useEffect } from 'react'
import { create } from 'zustand'
import type { Outfit } from '@/lib/app/hats'
import { forImage } from '@/lib/game/outfit'

type Notice = {
  /** what the picture under the pointer dresses the snowman in; it stays until the next picture */
  wear?: Outfit
  /** clicks anywhere on the page */
  clicks: number
}

export const useNotice = create<Notice>(() => ({ clicks: 0 }))

const HOST = 'a, button, li, tr, [data-tip]'

/** The winter figures answer to the page: they watch what is hovered and count the clicks. */
export function useNoticing(live: boolean) {
  useEffect(() => {
    if (!live) return
    let last: Element | null = null
    const over = (e: PointerEvent) => {
      const el = e.target as Element
      const host = el.closest(HOST) ?? el
      if (host === last) return
      last = host
      const img = host.matches('img') ? host : host.querySelector('img')
      const wear = img && forImage(img.getAttribute('src') ?? '', img.getAttribute('alt') ?? '')
      if (wear) useNotice.setState({ wear })
    }
    const down = () => useNotice.setState((s) => ({ clicks: s.clicks + 1 }))
    addEventListener('pointerover', over, { passive: true })
    addEventListener('pointerdown', down, { passive: true })
    return () => {
      removeEventListener('pointerover', over)
      removeEventListener('pointerdown', down)
      useNotice.setState({ wear: undefined })
    }
  }, [live])
}
