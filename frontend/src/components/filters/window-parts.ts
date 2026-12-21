import { WindowKind } from '@/lib/nav/window'
import type { Field, PanelProps } from './filter-panel'

// the Patches chip lists single patches; a range stays listed while it is the chosen window
const onePatch = (key: string) => /^patches-(.+)-\1$/.test(key)

export function windowParts(p: PanelProps) {
  const field = (kind: WindowKind, label: string): Field => {
    const choices = p.windows.filter(
      (w) =>
        w.kind === kind && (kind !== WindowKind.patch || onePatch(w.value) || w.value === p.window),
    )
    // patches newest first
    if (kind === WindowKind.patch)
      choices.sort((a, b) => b.value.localeCompare(a.value, 'en', { numeric: true }))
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
    patch: field(WindowKind.patch, 'Patch'),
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
      text: chosen?.label ?? 'Any',
      changed: !!chosen && p.window !== fallback,
      reset: () => p.onWindow(fallback),
      shown: f.choices.length > 0,
    }
  })
  return { w, chips: chips.filter((c) => c.shown) }
}

export const windowChanges = (p: PanelProps) =>
  windowChipSpecs(p).chips.filter((c) => c.changed).length
