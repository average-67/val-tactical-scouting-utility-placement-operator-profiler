import { useEffect } from 'react'

const CODE = [
  'arrowup',
  'arrowup',
  'arrowdown',
  'arrowdown',
  'arrowleft',
  'arrowright',
  'arrowleft',
  'arrowright',
]

export function konamiStep(progress: number, key: string) {
  const k = key.toLowerCase()
  if (k === CODE[progress]) return progress + 1
  if (k === 'arrowup') return progress === 2 ? 2 : 1
  return 0
}

export const typingIn = (target: EventTarget | null) =>
  target instanceof Element &&
  !!target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')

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
