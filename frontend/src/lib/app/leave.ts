export const SHRINK: Keyframe[] = [
  { clipPath: 'inset(0 0 0 0)' },
  { clipPath: 'inset(50% 100% 50% 0 round 3px)' },
]
export const FOLD: Keyframe[] = [
  { clipPath: 'inset(0 0 0 0)' },
  { clipPath: 'inset(0 100% 100% 0 round 8px)' },
]
export const LEAVE_MS = 160
export const LEAVE_STEP_MS = 140

const moving = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: no-preference)').matches

export function leave(els: (Element | null | undefined)[], done: () => void, frames = SHRINK) {
  const live = els.filter((el): el is Element => typeof el?.animate === 'function')
  if (live.length === 0 || !moving()) return done()
  const runs = live.map((el, i) =>
    el.animate(frames, {
      duration: LEAVE_MS,
      delay: i * LEAVE_STEP_MS,
      easing: 'cubic-bezier(0.4, 0, 1, 1)',
      fill: 'forwards',
    }),
  )
  runs.at(-1)!.onfinish = () => {
    done()
    setTimeout(() => runs.forEach((run) => run.cancel()), 600)
  }
}
