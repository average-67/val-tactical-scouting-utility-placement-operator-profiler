import { stillMotion } from './motion'

const LONGEST_MS = 700 // a slower answer comes in on the new page
const STEP_MS = 16
const CALM_STEPS = 3 // the queries of a new page start a moment after it is mounted

async function settled(busy: () => boolean) {
  const end = performance.now() + LONGEST_MS
  for (let calm = 0; calm < CALM_STEPS && performance.now() < end; calm = busy() ? 0 : calm + 1)
    await new Promise((done) => setTimeout(done, STEP_MS))
}

type Commit = () => Promise<void>

/**
 * The old view stays on the screen until the new one has its answers. Then another page slides in,
 * and after a choice on the same page only what is different fades over (`data-change` in motion.css).
 */
export function viewChanger(busy: () => boolean) {
  const root = document.documentElement
  let shown: string | undefined
  let latest: object | undefined
  return (commit: Commit) => {
    const from = shown
    shown = location.pathname
    if (from === undefined || !('startViewTransition' in document) || stillMotion()) return commit()
    root.dataset.change = from === shown ? 'pick' : 'page'
    root.style.setProperty('--scrolled', `${-scrollY}px`)
    const change = document.startViewTransition(async () => {
      await commit()
      await settled(busy)
    })
    latest = change
    change.ready.catch(() => {}) // a newer change took over, or the tab is hidden
    return change.finished.finally(() => {
      if (latest === change) delete root.dataset.change
    })
  }
}
