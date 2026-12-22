import { create } from 'zustand'

export const SlotKind = { entity: 'entity', map: 'map' } as const
export type SlotKind = (typeof SlotKind)[keyof typeof SlotKind]
export const ReportBlockKind = {
  note: 'note',
  list: 'list',
  map: 'map',
  check: 'check',
  board: 'board',
} as const
export type ReportBlockKind = (typeof ReportBlockKind)[keyof typeof ReportBlockKind]
export type BoardRow = {
  id: string
  label: string
  kind: SlotKind
  max: number
  items: string[]
  badges?: Record<string, string>
}
export type Pin = { name: string; x: number; y: number }
export type OwnBlock = {
  kind: ReportBlockKind
  title: string
  text: string
  items: string[]
  map: string
  checked?: string[]
  rows?: BoardRow[]
  pins?: Pin[]
}
export type Layout = {
  // every section on the sheet, top to bottom
  sections: string[]
  // width of a section in sixths of the page; absent: its own default
  size: Record<string, number>
  hidden: string[]
  off: Record<string, string[]>
  own: Record<string, OwnBlock>
  order?: Record<string, string[]>
}
export type Draft = Layout & { text: Record<string, string> }
export type Template = { name: string; layout: Layout }

export const useEditMode = create<{ editing: boolean; set: (v: boolean) => void }>((set) => ({
  editing: false,
  set: (editing) => set({ editing }),
}))

export const emptyDraft = (): Draft => ({
  sections: [],
  size: {},
  hidden: [],
  off: {},
  own: {},
  text: {},
})

const read = <T>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export const draftKey = (game: string, team: string, opponent: string | null, window?: string) =>
  `report-draft:${game}:${team}:${opponent ?? ''}:${window ?? 'default'}`
const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)
const strings = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
const KINDS: ReportBlockKind[] = Object.values(ReportBlockKind)
const row = (r: unknown): BoardRow[] =>
  isObj(r) &&
  typeof r.id === 'string' &&
  typeof r.label === 'string' &&
  (r.kind === SlotKind.entity || r.kind === SlotKind.map) &&
  typeof r.max === 'number'
    ? [
        {
          id: r.id,
          label: r.label,
          kind: r.kind,
          max: r.max,
          items: strings(r.items),
          ...(isObj(r.badges) && {
            badges: entries(r.badges, (x) => (typeof x === 'string' ? x : undefined)),
          }),
        },
      ]
    : []
const block = (v: unknown): OwnBlock | undefined =>
  isObj(v) && KINDS.includes(v.kind as OwnBlock['kind'])
    ? {
        kind: v.kind as OwnBlock['kind'],
        title: typeof v.title === 'string' ? v.title : '',
        text: typeof v.text === 'string' ? v.text : '',
        items: strings(v.items),
        map: typeof v.map === 'string' ? v.map : '',
        ...('checked' in v && { checked: strings(v.checked) }),
        ...(Array.isArray(v.rows) && { rows: v.rows.flatMap(row) }),
        ...(Array.isArray(v.pins) && {
          pins: v.pins.filter(
            (p): p is Pin =>
              isObj(p) &&
              typeof p.name === 'string' &&
              typeof p.x === 'number' &&
              typeof p.y === 'number',
          ),
        }),
      }
    : undefined
const entries = <T>(v: unknown, keep: (x: unknown) => T | undefined) =>
  Object.fromEntries(
    Object.entries(isObj(v) ? v : {}).flatMap(([k, x]) => {
      const y = keep(x)
      return y === undefined ? [] : [[k, y]]
    }),
  ) as Record<string, T>

export function cleanDraft(v: unknown): Draft {
  const d = isObj(v) ? v : {}
  return {
    // drafts saved before 2026-12-22 kept two lists, the cover page and the later ones
    sections: 'sections' in d ? strings(d.sections) : [...strings(d.cover), ...strings(d.later)],
    size: entries(d.size, (x) => (typeof x === 'number' && x > 0 ? clampSize(x) : undefined)),
    hidden: strings(d.hidden),
    off: entries(d.off, (x) => (Array.isArray(x) ? strings(x) : undefined)),
    own: entries(d.own, block),
    text: entries(d.text, (x) => (typeof x === 'string' ? x : undefined)),
    ...(isObj(d.order) && {
      order: entries(d.order, (x) => (Array.isArray(x) ? strings(x) : undefined)),
    }),
  }
}

export const loadDraft = (key: string): Draft => cleanDraft(read<unknown>(key, {}))
export const saveDraft = (key: string, draft: Draft) => write(key, draft)

export const withoutBadges = (layout: Layout): Layout => ({
  ...layout,
  own: Object.fromEntries(
    Object.entries(layout.own).map(([id, b]) => [
      id,
      b.rows
        ? {
            ...b,
            rows: b.rows.map((r) => ({
              id: r.id,
              label: r.label,
              kind: r.kind,
              max: r.max,
              items: r.items,
            })),
          }
        : b,
    ]),
  ),
})
export const loadTemplates = (game: string): Template[] => {
  const list = read<unknown>(`report-templates:${game}`, [])
  if (!Array.isArray(list)) return []
  return list.flatMap((t) => {
    if (!isObj(t) || typeof t.name !== 'string' || !isObj(t.layout)) return []
    const { text: _, ...layout } = cleanDraft(t.layout)
    return [{ name: t.name, layout: withoutBadges(layout) }]
  })
}
export const saveTemplates = (game: string, list: Template[]) =>
  write(`report-templates:${game}`, list)

export const reconcile = (stored: string[], known: string[], own: Record<string, unknown>) => [
  ...stored.filter((id) => known.includes(id) || id in own),
  ...known.filter((id) => !stored.includes(id)),
]

export function moveBy(list: string[], id: string, by: number) {
  const i = list.indexOf(id)
  const j = i + by
  if (i < 0 || j < 0 || j >= list.length) return list
  const next = list.filter((x) => x !== id)
  next.splice(j, 0, id)
  return next
}

export function moveOnto(list: string[], id: string, target: string) {
  const i = list.indexOf(id)
  const t = list.indexOf(target)
  if (i < 0 || t < 0 || i === t) return list
  const next = list.filter((x) => x !== id)
  next.splice(t, 0, id)
  return next
}

export function insertAfter(list: string[], after: string | undefined, id: string) {
  const i = after ? list.indexOf(after) : -1
  const next = [...list]
  next.splice(i < 0 ? next.length : i + 1, 0, id)
  return next
}

export const ordered = (keys: string[], stored: string[] = []) => reconcile(stored, keys, {})

export function reorderIn(stored: string[] = [], keys: string[], id: string, target: string) {
  return [
    ...stored.filter((k) => !keys.includes(k)),
    ...moveOnto(ordered(keys, stored), id, target),
  ]
}

export const COLS = 6
const MIN_COLS = 2
// A dragged width snapped to whole sixths of the page, a third at least.
export const clampSize = (n: number) => Math.min(COLS, Math.max(MIN_COLS, Math.round(n)))

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0.5))

export function placePin(pins: Pin[] = [], name: string, x: number, y: number, index?: number) {
  const pin = { name, x: clamp01(x), y: clamp01(y) }
  return index === undefined ? [...pins, pin] : pins.map((p, i) => (i === index ? pin : p))
}

const badge = (badges: Record<string, string> | undefined, name: string, value?: string) => {
  const next = { ...badges }
  if (value) next[name] = value
  else delete next[name]
  return next
}

export type Place = { row: string; index: number }

export function moveToken(rows: BoardRow[], from: Place, to: Place) {
  const a = rows.find((r) => r.id === from.row)
  const b = rows.find((r) => r.id === to.row)
  const name = a?.items[from.index]
  if (!a || !b || name === undefined || a.kind !== b.kind) return rows
  if (a !== b && (b.items.includes(name) || b.items.length >= b.max)) return rows
  const items = (r: BoardRow) => {
    let next = r.id === a.id ? r.items.filter((_, i) => i !== from.index) : r.items
    if (r.id === b.id) next = [...next.slice(0, to.index), name, ...next.slice(to.index)]
    return next
  }
  const carry = (r: BoardRow) =>
    a === b || !a.badges?.[name]
      ? {}
      : { badges: badge(r.badges, name, r === b ? a.badges[name] : undefined) }
  return rows.map((r) => (r === a || r === b ? { ...r, items: items(r), ...carry(r) } : r))
}

export function addToken(
  rows: BoardRow[],
  row: string,
  name: string,
  index?: number,
  value?: string,
) {
  const r = rows.find((x) => x.id === row)
  if (!r || r.items.includes(name) || r.items.length >= r.max) return rows
  const items = [...r.items]
  items.splice(index ?? items.length, 0, name)
  return rows.map((x) =>
    x === r
      ? {
          ...x,
          items,
          ...((value || x.badges?.[name]) && { badges: badge(x.badges, name, value) }),
        }
      : x,
  )
}

export const removeToken = (rows: BoardRow[], row: string, index: number) =>
  rows.map((r) =>
    r.id === row
      ? {
          ...r,
          items: r.items.filter((_, i) => i !== index),
          ...(r.badges?.[r.items[index]] && { badges: badge(r.badges, r.items[index]) }),
        }
      : r,
  )
