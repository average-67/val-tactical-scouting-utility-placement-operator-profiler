import { stillMotion } from './motion'

const LONGEST_MS = 700
const STEP_MS = 16
const CALM_STEPS = 3

async function settled(busy: () => boolean) {
  const end = performance.now() + LONGEST_MS
  for (let calm = 0; calm < CALM_STEPS && performance.now() < end; calm = busy() ? 0 : calm + 1)
    await new Promise((done) => setTimeout(done, STEP_MS))
}

type Commit = () => Promise<void>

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
    change.ready.catch(() => {})
    return change.finished.finally(() => {
      if (latest === change) delete root.dataset.change
    })
  }
}
