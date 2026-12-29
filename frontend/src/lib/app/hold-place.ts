import type { AnyRouter } from '@tanstack/react-router'

const INPUTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

export const isHeld = () => document.documentElement.dataset.held !== undefined

export function holdPlace(show: () => void) {
  const { dataset } = document.documentElement
  const growth = new ResizeObserver(show)
  const letGo = () => {
    growth.disconnect()
    delete dataset.held
    INPUTS.forEach((input) => window.removeEventListener(input, letGo))
  }
  dataset.held = ''
  growth.observe(document.body)
  INPUTS.forEach((input) => window.addEventListener(input, letGo, { passive: true }))
  return letGo
}

export function keepPlaces(router: Pick<AnyRouter, 'subscribe'>) {
  const left = new Map<string | undefined, number>()
  let letGo: (() => void) | undefined
  router.subscribe('onBeforeLoad', ({ fromLocation }) => {
    if (fromLocation) left.set(fromLocation.state.__TSR_key, window.scrollY)
  })
  router.subscribe('onRendered', ({ toLocation: { state, hash } }) => {
    letGo?.()
    const place = left.get(state.__TSR_key)
    if (place !== undefined) letGo = holdPlace(() => window.scrollTo(0, place))
    else if (hash) letGo = holdPlace(() => document.getElementById(hash)?.scrollIntoView())
    else letGo = undefined
  })
}
