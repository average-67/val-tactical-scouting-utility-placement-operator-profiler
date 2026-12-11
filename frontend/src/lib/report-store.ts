import { create } from 'zustand'

/** Same file in both apps: what a coach changed in the match report, kept in this browser. Nothing here touches the data. */

export type Group = 'cover' | 'later'
export type OwnBlock = { kind: 'note' | 'list' | 'map'; title: string; text: string; items: string[]; map: string }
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
