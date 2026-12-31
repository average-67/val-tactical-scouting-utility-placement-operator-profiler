import { useEffect } from 'react'
import { create } from 'zustand'

export const useNotice = create<{ clicks: number }>(() => ({ clicks: 0 }))

export function useNoticing(live: boolean) {
  useEffect(() => {
    if (!live) return
    const down = () => useNotice.setState((s) => ({ clicks: s.clicks + 1 }))
    addEventListener('pointerdown', down, { passive: true })
    return () => removeEventListener('pointerdown', down)
  }, [live])
}
