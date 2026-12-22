import {
  type Announcements,
  type CollisionDetection,
  KeyboardSensor,
  type KeyboardCoordinateGetter,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { createContext, type ReactNode } from 'react'
import type { BoardRow, Draft, Place, ReportBlockKind } from '@/lib/report/report-store'
import { moveToken } from '@/lib/report/report-store'

// size: its width in sixths of the page when the draft sets none
export type SectionDef = { id: string; title: string; size?: number; render: () => ReactNode }
export type Entity = { name: string; icon: ReactNode }
export type MapChoice = { id: string; label: string; node: ReactNode }
export type BoardDef = {
  title: string
  rows: BoardRow[]
  entity: Entity[]
  map?: Entity[]
  noun: string
}

export type Api = {
  editing: boolean
  draft: Draft
  update: (fn: (d: Draft) => Draft) => void
  say: (s: string) => void
  saved: boolean
  keep: (ok: boolean) => void
  setText: (id: string, value?: string, orig?: string) => void
  toggleItem: (section: string, key: string) => void
  pool: Entity[]
  maps?: MapChoice[]
  board?: BoardDef
  picked: string
  pick: (name: string) => void
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
}

export const EditorCtx = createContext<Api | null>(null)
export const SectionCtx = createContext('cover')
export const OrderCtx = createContext<{
  order: string[]
  defs: Record<string, SectionDef>
}>({ order: [], defs: {} })
export const ListCtx = createContext<{ id: string; keys: string[] } | null>(null)

export type Kind = BoardRow['kind']
export type Spot =
  | {
      type: 'token'
      block: string
      row: string
      label: string
      index: number
      name: string
      kind: Kind
    }
  | {
      type: 'copy'
      label: string
      name?: string
      kind?: Kind
      badge?: string
      list?: string
      keys?: string[]
      section?: string
      key?: string
    }
  | { type: 'pin'; block: string; index: number; name: string; label: string }
  | { type: 'row'; block: string; row: string; label: string; kind: Kind }
  | { type: 'mini'; block: string; label: string }
  | { type: 'section'; id: string; label: string }
  // a palette block: a new own block, or a data section that is off the sheet
  | { type: 'new'; label: string; kind?: ReportBlockKind; section?: string }
  | { type: 'sheet'; label: string }

export const DIRS: Record<string, [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
}

export const spot = (x: { data: { current?: unknown } } | null | undefined) =>
  x?.data.current as Spot | undefined

function fits(a: Spot, o: Spot) {
  if (o.type === 'section') return a.type === 'section' || a.type === 'new'
  if (o.type === 'sheet') return a.type === 'new'
  if (o.type === 'row' || o.type === 'token')
    return a.type === 'token'
      ? a.block === o.block && a.kind === o.kind
      : a.type === 'copy' && !!a.name && a.kind === o.kind
  if (o.type === 'copy') return a.type === 'copy' && !!a.list && a.list === o.list
  if (o.type === 'mini')
    return (
      (a.type === 'copy' && !!a.name && a.kind === 'entity') ||
      (a.type === 'pin' && a.block === o.block)
    )
  return false
}

export const collide: CollisionDetection = (args) => {
  const a = spot(args.active)!
  const droppableContainers = args.droppableContainers.filter((c) => fits(a, spot(c)!))
  if (!args.pointerCoordinates) return rectIntersection({ ...args, droppableContainers })
  // the smallest target under the pointer wins: a token before its row, a section before the sheet
  const under = pointerWithin({ ...args, droppableContainers }).sort(
    (x, y) =>
      Number(/^(row:|sheet)/.test(String(x.id))) - Number(/^(row:|sheet)/.test(String(y.id))),
  )
  return under.length === 0 && a.type === 'section'
    ? closestCenter({ ...args, droppableContainers })
    : under
}

export const keyboardSlots: KeyboardCoordinateGetter = (
  event,
  { context: { active, collisionRect, droppableRects, droppableContainers, over } },
) => {
  const d = DIRS[event.code]
  if (!d || !active || !collisionRect) return undefined
  event.preventDefault()
  const a = spot(active)!
  const cx = collisionRect.left + collisionRect.width / 2
  const cy = collisionRect.top + collisionRect.height / 2
  let best: { left: number; top: number; width: number; height: number } | undefined
  let score = Infinity
  for (const c of droppableContainers.getEnabled()) {
    const r = droppableRects.get(c.id)
    if (!r || c.id === over?.id || !fits(a, spot(c)!)) continue
    const ahead =
      d[0] > 0
        ? r.left > cx
        : d[0] < 0
          ? r.left + r.width < cx
          : d[1] > 0
            ? r.top > cy
            : r.top + r.height < cy
    if (!ahead) continue
    const dx = r.left + r.width / 2 - cx
    const dy = r.top + r.height / 2 - cy
    const along = dx * d[0] + dy * d[1]
    const s = along + 2 * Math.abs(d[0] ? dy : dx)
    if (s < score) [score, best] = [s, r]
  }
  return (
    best && {
      x: best.left + (best.width - collisionRect.width) / 2,
      y: best.top + (best.height - collisionRect.height) / 2,
    }
  )
}

const named = (s?: Spot) => (s && 'name' in s && s.name) || s?.label
const where = (o: Spot) =>
  o.type === 'token'
    ? `${o.label}, place ${o.index + 1}`
    : o.type === 'copy'
      ? `the place of ${o.label}`
      : o.label
export const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${named(spot(active))}.`,
  onDragOver: ({ active, over }) =>
    over
      ? `${named(spot(active))} is over ${where(spot(over)!)}.`
      : `${named(spot(active))} is off the board: dropped here, it leaves its row.`,
  onDragEnd: () => undefined,
  onDragCancel: ({ active }) => `${named(spot(active))} put back where it was.`,
}
export const screenReaderInstructions = {
  draggable:
    'Press Space to pick it up, the arrow keys to move it between slots, Space to drop it, Escape to cancel.',
}

export function useDragSensors(keys: KeyboardCoordinateGetter) {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keys }),
  )
}

export function tokenMove(rows: BoardRow[], from: Place, to: Place): [BoardRow[], string] {
  const next = moveToken(rows, from, to)
  if (next === rows)
    return [rows, 'Cannot move there: the row is full, holds it already or takes another kind.']
  const name = rows.find((r) => r.id === from.row)!.items[from.index]
  const target = next.find((r) => r.id === to.row)!
  return [
    next,
    `${name}: ${target.label}, ${target.items.indexOf(name) + 1} of ${target.items.length}.`,
  ]
}

export const focusToken = (block: string, row: string, name: string) =>
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLElement>(`[data-token="${CSS.escape(`${block}:${row}:${name}`)}"]`)
      ?.focus(),
  )
