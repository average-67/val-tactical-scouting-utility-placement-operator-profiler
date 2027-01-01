import { joinWindow, splitWindow } from '@/lib/nav/window'
import type { Choice, Field, PanelProps } from './filter-panel'

export function windowFields(p: PanelProps): Field[] {
  const cut = splitWindow(p.window)
  const counted = (list: Choice[] = []) =>
    list.map((x) => ({ ...x, count: undefined, note: `${x.count} ${p.unit}` }))
  const { events = [] } = p
  const [seasons, patches] = [p.seasons, p.patches].map(counted)
  const scope = (key: string, label: string, choices: Choice[], segmented?: boolean): Field => ({
    key,
    label,
    multi: true,
    segmented,
    choices,
    values: choices.map((c) => c.value).filter((v) => cut.scopes.includes(v)),
    onChange: (next) =>
      p.onWindow(
        joinWindow({ scopes: next.length > 1 && next.length === choices.length ? [] : next }),
      ),
  })
  const range = (from?: string, to?: string) => p.onWindow(joinWindow({ ...cut, from, to }))
  const at = (v?: string) => patches.findIndex((x) => x.value === v)
  const newest = patches[0]?.value
  return [
    scope('window-season', 'Season', seasons, true),
    scope('window-event', 'Event', events),
    {
      key: 'window-from',
      label: 'Patches from',
      choices: patches,
      values: cut.from ? [cut.from] : [],
      onChange: ([from]: string[]) =>
        from ? range(from, cut.to && at(cut.to) <= at(from) ? cut.to : newest) : range(),
    },
    {
      key: 'window-to',
      label: 'to',
      required: true,
      choices: cut.from ? patches.slice(0, at(cut.from) + 1) : [],
      values: cut.to ? [cut.to] : [],
      onChange: ([to]: string[]) => range(cut.from, to),
    },
  ].filter((f) => f.choices.length > 0)
}
