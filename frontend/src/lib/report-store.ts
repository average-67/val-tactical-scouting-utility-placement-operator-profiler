import { create } from 'zustand'

/** Same file in both apps: what a coach changed in the match report, kept in this browser. Nothing here touches the data. */

export type Group = 'cover' | 'later'
/** A row of a planning board: champions or agents (`entity`), or maps, up to `max`; `badges` keeps the x/n of a name copied from a data tile. */
export type BoardRow = { id: string; label: string; kind: 'entity' | 'map'; max: number; items: string[]; badges?: Record<string, string> }
/** An icon placed on a map block, at `x` and `y` from 0 to 1 across the image. */
export type Pin = { name: string; x: number; y: number }
/** A coach's own block: a note, a list, a map (with `pins`), a checklist (`items` with `checked`) or a planning board (`rows`). */
export type OwnBlock = { kind: 'note' | 'list' | 'map' | 'check' | 'board'; title: string; text: string; items: string[]; map: string; checked?: string[]; rows?: BoardRow[]; pins?: Pin[] }
/** The shape of a report: saved in templates. `order` holds the coach's tile order per section; absent means the data order. */
export type Layout = { cover: string[]; later: string[]; hidden: string[]; off: Record<string, string[]>; own: Record<string, OwnBlock>; order?: Record<string, string[]> }
/** A layout plus the edited sentences, which belong to one report only. */
export type Draft = Layout & { text: Record<string, string> }
export type Template = { name: string; layout: Layout }

export const useEditMode = create<{ editing: boolean; set: (v: boolean) => void }>((set) => ({ editing: false, set: (editing) => set({ editing }) }))

export const emptyDraft = (): Draft => ({ cover: [], later: [], hidden: [], off: {}, own: {}, text: {} })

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
  } catch {
    // storage full or blocked: the edits stay in memory for this visit
  }
}

export type SheetTheme = 'light' | 'dark'
/** The paper's colours on screen and in print: a preference of this browser, not of one report. */
export const useSheetTheme = create<{ theme: SheetTheme; set: (t: SheetTheme) => void }>((set) => ({
  theme: read<SheetTheme>('report-sheet-theme', 'light') === 'dark' ? 'dark' : 'light',
  set: (theme) => {
    write('report-sheet-theme', theme)
    set({ theme })
  },
}))

export const draftKey = (game: string, team: string, opponent: string, window?: string) => `report-draft:${game}:${team}:${opponent}:${window ?? 'default'}`
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const KINDS: OwnBlock['kind'][] = ['note', 'list', 'map', 'check', 'board']
const row = (r: unknown): BoardRow[] =>
  isObj(r) && typeof r.id === 'string' && typeof r.label === 'string' && (r.kind === 'entity' || r.kind === 'map') && typeof r.max === 'number'
    ? [{ id: r.id, label: r.label, kind: r.kind, max: r.max, items: strings(r.items), ...(isObj(r.badges) && { badges: entries(r.badges, (x) => (typeof x === 'string' ? x : undefined)) }) }]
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
        ...(Array.isArray(v.pins) && { pins: v.pins.filter((p): p is Pin => isObj(p) && typeof p.name === 'string' && typeof p.x === 'number' && typeof p.y === 'number') }),
      }
    : undefined
const entries = <T>(v: unknown, keep: (x: unknown) => T | undefined) =>
  Object.fromEntries(Object.entries(isObj(v) ? v : {}).flatMap(([k, x]) => {
    const y = keep(x)
    return y === undefined ? [] : [[k, y]]
  })) as Record<string, T>

/** A stored draft or layout keeps only the fields of the right type: an older shape or a hand-edited key never breaks the editor. */
export function cleanDraft(v: unknown): Draft {
  const d = isObj(v) ? v : {}
  return {
    cover: strings(d.cover),
    later: strings(d.later),
    hidden: strings(d.hidden),
    off: entries(d.off, (x) => (Array.isArray(x) ? strings(x) : undefined)),
    own: entries(d.own, block),
    text: entries(d.text, (x) => (typeof x === 'string' ? x : undefined)),
    ...(isObj(d.order) && { order: entries(d.order, (x) => (Array.isArray(x) ? strings(x) : undefined)) }),
  }
}

export const loadDraft = (key: string): Draft => cleanDraft(read<unknown>(key, {}))
export const saveDraft = (key: string, draft: Draft) => write(key, draft)
export const loadTemplates = (game: string): Template[] => {
  const list = read<unknown>(`report-templates:${game}`, [])
  if (!Array.isArray(list)) return []
  return list.flatMap((t) => {
    if (!isObj(t) || typeof t.name !== 'string' || !isObj(t.layout)) return []
    const { text: _, ...layout } = cleanDraft(t.layout)
    return [{ name: t.name, layout }]
  })
}
export const saveTemplates = (game: string, list: Template[]) => write(`report-templates:${game}`, list)

/** Stored order first (dropping what no longer exists), then new sections in their default order. */
export const reconcile = (stored: string[], known: string[], own: Record<string, unknown>) => [...stored.filter((id) => known.includes(id) || id in own), ...known.filter((id) => !stored.includes(id))]

export function moveBy(list: string[], id: string, by: number) {
  const i = list.indexOf(id)
  const j = i + by
  if (i < 0 || j < 0 || j >= list.length) return list
  const next = list.filter((x) => x !== id)
  next.splice(j, 0, id)
  return next
}

/** Drop `id` on `target`: it takes the target's place, so dragging down lands after it and up lands before it. */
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

/** Own blocks may cross from the cover's end to the later pages' start and back; elsewhere this is `moveBy`. */
export function moveAcross(lists: { cover: string[]; later: string[] }, id: string, by: number) {
  const { cover, later } = lists
  if (by > 0 && cover.at(-1) === id) return { cover: cover.slice(0, -1), later: [id, ...later] }
  if (by < 0 && later[0] === id) return { cover: [...cover, id], later: later.slice(1) }
  const g = cover.includes(id) ? 'cover' : 'later'
  const next = moveBy(lists[g], id, by)
  return next === lists[g] ? lists : { ...lists, [g]: next }
}

/** Drag a section onto another's place. Data sections stay in their group; own blocks may cross, landing at the near end of the other group. */
export function dropSection(lists: { cover: string[]; later: string[] }, id: string, target: string, own: boolean) {
  const from: Group = lists.cover.includes(id) ? 'cover' : 'later'
  const to: Group = lists.cover.includes(target) ? 'cover' : 'later'
  if (from === to) {
    const next = moveOnto(lists[from], id, target)
    return next === lists[from] ? lists : { ...lists, [from]: next }
  }
  if (!own || !lists[to].includes(target)) return lists
  const dest = lists[to].filter((x) => x !== id)
  dest.splice(dest.indexOf(target) + (to === 'cover' ? 1 : 0), 0, id)
  return { ...lists, [from]: lists[from].filter((x) => x !== id), [to]: dest } as { cover: string[]; later: string[] }
}

/** The keys of one list in the coach's order: stored keys first, new ones after in data order. */
export const ordered = (keys: string[], stored: string[] = []) => reconcile(stored, keys, {})

/** Move `id` onto `target` inside one list; the section's stored order keeps the keys of its other lists. */
export function reorderIn(stored: string[] = [], keys: string[], id: string, target: string) {
  return [...stored.filter((k) => !keys.includes(k)), ...moveOnto(ordered(keys, stored), id, target)]
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0.5))

/** Place a new pin, or move pin `index`, kept inside the image. */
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

/** Move a token: within its row, or to a row of the same kind that is not full and does not hold it yet. */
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
  // the x/n badge travels with the name
  const carry = (r: BoardRow) => (a === b || !a.badges?.[name] ? {} : { badges: badge(r.badges, name, r === b ? a.badges[name] : undefined) })
  return rows.map((r) => (r === a || r === b ? { ...r, items: items(r), ...carry(r) } : r))
}

/** Add a name at `index` (the end by default), with the x/n `badge` of the tile it was copied from. */
export function addToken(rows: BoardRow[], row: string, name: string, index?: number, value?: string) {
  const r = rows.find((x) => x.id === row)
  if (!r || r.items.includes(name) || r.items.length >= r.max) return rows
  const items = [...r.items]
  items.splice(index ?? items.length, 0, name)
  return rows.map((x) => (x === r ? { ...x, items, ...((value || x.badges?.[name]) && { badges: badge(x.badges, name, value) }) } : x))
}

export const removeToken = (rows: BoardRow[], row: string, index: number) =>
  rows.map((r) => (r.id === row ? { ...r, items: r.items.filter((_, i) => i !== index), ...(r.badges?.[r.items[index]] && { badges: badge(r.badges, r.items[index]) }) } : r))
