import { create } from 'zustand'

/** Same file in both apps: what a coach changed in the match report, kept in this browser. Nothing here touches the data. */

export type Group = 'cover' | 'later'
/** A row of a planning board: champions or agents (`entity`), or maps, up to `max`. */
export type BoardRow = { id: string; label: string; kind: 'entity' | 'map'; max: number; items: string[] }
/** A coach's own block: a note, a list, a map, a checklist (`items` with `checked`) or a planning board (`rows`). */
export type OwnBlock = { kind: 'note' | 'list' | 'map' | 'check' | 'board'; title: string; text: string; items: string[]; map: string; checked?: string[]; rows?: BoardRow[] }
/** The shape of a report: saved in templates. */
export type Layout = { cover: string[]; later: string[]; hidden: string[]; off: Record<string, string[]>; own: Record<string, OwnBlock> }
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
export const loadDraft = (key: string): Draft => ({ ...emptyDraft(), ...read<Partial<Draft>>(key, {}) })
export const saveDraft = (key: string, draft: Draft) => write(key, draft)
export const loadTemplates = (game: string) => read<Template[]>(`report-templates:${game}`, [])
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
  return rows.map((r) => (r === a || r === b ? { ...r, items: items(r) } : r))
}

export function addToken(rows: BoardRow[], row: string, name: string) {
  const r = rows.find((x) => x.id === row)
  if (!r || r.items.includes(name) || r.items.length >= r.max) return rows
  return rows.map((x) => (x === r ? { ...x, items: [...x.items, name] } : x))
}

export const removeToken = (rows: BoardRow[], row: string, index: number) => rows.map((r) => (r.id === row ? { ...r, items: r.items.filter((_, i) => i !== index) } : r))
