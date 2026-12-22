import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { type Draft, loadDraft, saveDraft } from '@/lib/report/report-store'

// How many changes the undo keeps.
const STEPS = 100

type Steps = { past: Draft[]; now: Draft; future: Draft[] }

// The report's draft: saved in this browser on every change, with undo and redo while it is open.
export function useDraft(key: string, editing: boolean, say: (s: string) => void) {
  const [steps, setSteps] = useState<Steps>(() => ({ past: [], now: loadDraft(key), future: [] }))
  const [saved, keep] = useState(true)
  // several updates of one event each build on the last one
  const latest = useRef(steps)
  const put = (next: Steps) => {
    latest.current = next
    setSteps(next)
    keep(saveDraft(key, next.now))
  }
  const update = (fn: (d: Draft) => Draft) => {
    const { past, now } = latest.current
    put({ past: [...past.slice(1 - STEPS), now], now: fn(now), future: [] })
  }
  const undo = () => {
    const { past, now, future } = latest.current
    const back = past.at(-1)
    if (!back) return
    put({ past: past.slice(0, -1), now: back, future: [now, ...future] })
    say('Undone.')
  }
  const redo = () => {
    const { past, now, future } = latest.current
    if (future.length === 0) return
    put({ past: [...past, now], now: future[0], future: future.slice(1) })
    say('Done again.')
  }
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return
    // inside a text the browser undoes the typing itself
    if ((e.target as HTMLElement).closest('input, textarea, [contenteditable]')) return
    e.preventDefault()
    if (e.shiftKey) redo()
    else undo()
  })
  useEffect(() => {
    if (!editing) return
    const listen = (e: KeyboardEvent) => onKey(e)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [editing])
  useLayoutEffect(() => {
    latest.current = steps
  }, [steps])
  return {
    draft: steps.now,
    update,
    undo,
    redo,
    canUndo: steps.past.length > 0,
    canRedo: steps.future.length > 0,
    saved,
    keep,
  }
}
