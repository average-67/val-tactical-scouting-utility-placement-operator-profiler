import { WindowKind, windowLabel } from '@/lib/nav/window'
import type { Field, PanelProps } from './filter-panel'

const SPAN = /^patches-(.+)-(.+)$/
const byVersion = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })

// The Patch filter ticks single patches; the window is the stretch from the oldest ticked patch
// to the newest, so the patches between are ticked with them.
function patchField(p: PanelProps): Field {
  const singles = p.windows.filter(
    (w) => w.kind === WindowKind.patch && SPAN.exec(w.value)?.[1] === SPAN.exec(w.value)?.[2],
  )
  const order = singles.map((w) => SPAN.exec(w.value)![1]).sort(byVersion) // oldest first
  const span = SPAN.exec(p.window)
  const [lo, hi] = span ? [order.indexOf(span[1]), order.indexOf(span[2])] : [-1, -1]
  const ticked = lo >= 0 && hi >= 0 ? order.slice(lo, hi + 1) : []
  const pick = (values: string[]) => {
    const now = values.map((v) => SPAN.exec(v)![1])
    if (now.length === 0) return p.onWindow(p.defaultWindow ?? WindowKind.all)
    const added = now.find((x) => !ticked.includes(x))
    let [i, j] = ticked.length ? [lo, hi] : [order.indexOf(now[0]), order.indexOf(now[0])]
    if (added) [i, j] = [Math.min(i, order.indexOf(added)), Math.max(j, order.indexOf(added))]
    else {
      const k = order.indexOf(ticked.find((x) => !now.includes(x)) ?? '')
      if (k === i) i += 1
      else if (k === j) j -= 1
      else if (k > i) j = k - 1
    }
    if (i > j) return p.onWindow(p.defaultWindow ?? WindowKind.all)
    p.onWindow(`patches-${order[i]}-${order[j]}`)
  }
  return {
    key: `window-${WindowKind.patch}`,
    label: 'Patch',
    any: 'Any',
    multi: true,
    // newest first
    choices: [...singles].sort((a, b) => byVersion(b.value, a.value)),
    values: ticked.map((x) => `patches-${x}-${x}`),
    onChange: pick,
  }
}

export function windowParts(p: PanelProps) {
  const field = (kind: WindowKind, label: string): Field => {
    const choices = p.windows.filter((w) => w.kind === kind)
    return {
      key: `window-${kind}`,
      label,
      any: 'Any',
      choices,
      values: choices.some((c) => c.value === p.window) ? [p.window] : [],
      onChange: (v) => p.onWindow(v[0] ?? WindowKind.all),
    }
  }
  return {
    season: field(WindowKind.season, 'Season'),
    event: field(WindowKind.event, 'Event'),
    patch: patchField(p),
  }
}

export type WindowParts = ReturnType<typeof windowParts>

export function windowChipSpecs(p: PanelProps) {
  const w = windowParts(p)
  const fallback = p.defaultWindow ?? WindowKind.all
  const chips = [w.season, w.event, w.patch].map((f) => {
    const chosen = f.choices.find((c) => c.value === f.values[0])
    return {
      key: f.key,
      label: f.label,
      field: f,
      text: f.values.length > 1 ? windowLabel(p.window) : (chosen?.label ?? 'Any'),
      changed: !!chosen && p.window !== fallback,
      reset: () => p.onWindow(fallback),
      shown: f.choices.length > 0,
    }
  })
  return { w, chips: chips.filter((c) => c.shown) }
}

export const windowChanges = (p: PanelProps) =>
  windowChipSpecs(p).chips.filter((c) => c.changed).length
