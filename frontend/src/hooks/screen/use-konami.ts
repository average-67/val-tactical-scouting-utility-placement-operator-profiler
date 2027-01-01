import { useEffect } from 'react'
import { CODE, konamiStep, typingIn } from '@/lib/app/winter/konami'

export function useKonami(onDone: () => void) {
  useEffect(() => {
    let progress = 0
    const key = (e: KeyboardEvent) => {
      if (typingIn(e.target)) return
      progress = konamiStep(progress, e.key)
      if (progress < CODE.length) return
      progress = 0
      onDone()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [onDone])
}
