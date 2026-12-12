import { type Announcements, type CollisionDetection, DndContext, type DragEndEvent, DragOverlay, KeyboardSensor, type KeyboardCoordinateGetter, MouseSensor, TouchSensor, closestCenter, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS as Css, getEventCoordinates } from '@dnd-kit/utilities'
import { ChevronDown, ChevronUp, GripVertical, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { Children, type ElementType, type ReactElement, type ReactNode, createContext, isValidElement, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { type BoardRow, type Draft, type Group, type OwnBlock, type Pin, type Place, type Template, addToken, draftKey as makeDraftKey, dropSection, emptyDraft, insertAfter, loadDraft, loadTemplates, moveAcross, moveBy, moveToken, ordered, placePin, reconcile, removeToken, reorderIn, saveDraft, saveTemplates, useEditMode } from '@/lib/report-store'
import { cn } from '@/lib/utils'
import { Select } from './filter-panel'

export { draftKey } from '@/lib/report-store'

/** Same file in both apps: the report editor. Routes list their sections; the editor hides, orders, edits and adds around them. */

export type SectionDef = { id: string; title: string; group: Group; render: () => ReactNode }
export type Entity = { name: string; icon: ReactNode }
export type MapChoice = { id: string; label: string; node: ReactNode }
/** The game's planning board: its starting rows and what the coach can search, champions or agents (`entity`) and maps. */
export type BoardDef = { title: string; rows: BoardRow[]; entity: Entity[]; map?: Entity[]; noun: string }

type Api = {
  editing: boolean
  draft: Draft
  update: (fn: (d: Draft) => Draft) => void
  /** Tells screen readers what a move did, in the editor's live region. */
  say: (s: string) => void
  setText: (id: string, value?: string, orig?: string) => void
  toggleItem: (section: string, key: string) => void
  pool: Entity[]
  maps?: MapChoice[]
  board?: BoardDef
  /** A tray icon chosen by a tap, to place on a map with a second tap: the one-pointer way, without dragging. */
  picked: string
  pick: (name: string) => void
}

const EditorCtx = createContext<Api | null>(null)
const SectionCtx = createContext('cover')
const OrderCtx = createContext<{ order: (g: Group) => string[]; defs: Record<string, SectionDef> }>({ order: () => [], defs: {} })
/** The tile list a data tile sits in: its drag id and its keys in data order. */
const ListCtx = createContext<{ id: string; keys: string[] } | null>(null)

type Kind = BoardRow['kind']
/** What a drag carries and what a drop target is: a board token, a copy (a data tile or a tray icon), a pin on a map, a board row or a map. */
type Spot =
  | { type: 'token'; block: string; row: string; label: string; index: number; name: string; kind: Kind }
  | { type: 'copy'; label: string; name?: string; kind?: Kind; badge?: string; list?: string; keys?: string[]; section?: string; key?: string }
  | { type: 'pin'; block: string; index: number; name: string; label: string }
  | { type: 'row'; block: string; row: string; label: string; kind: Kind }
  | { type: 'mini'; block: string; label: string }

/** Which drops a drag may snap to: tokens stay on their board and kind; copies go to rows of their kind, or to a map when they are champions or agents; a data tile reorders only inside its own list. */
function fits(a: Spot, o: Spot) {
  if (o.type === 'row' || o.type === 'token') return a.type === 'token' ? a.block === o.block && a.kind === o.kind : a.type === 'copy' && !!a.name && a.kind === o.kind
  if (o.type === 'copy') return a.type === 'copy' && !!a.list && a.list === o.list
  if (o.type === 'mini') return (a.type === 'copy' && !!a.name && a.kind === 'entity') || (a.type === 'pin' && a.block === o.block)
  return false
}

const spot = (x: { data: { current?: unknown } } | null | undefined) => x?.data.current as Spot | undefined

/** Pointer: the target under the finger or mouse, a slot before its row. Keyboard: the target the arrows moved onto. */
const collide: CollisionDetection = (args) => {
  const a = spot(args.active)!
  const droppableContainers = args.droppableContainers.filter((c) => fits(a, spot(c)!))
  if (!args.pointerCoordinates) return rectIntersection({ ...args, droppableContainers })
  return pointerWithin({ ...args, droppableContainers }).sort((x, y) => Number(String(x.id).startsWith('row:')) - Number(String(y.id).startsWith('row:')))
}

const DIRS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }

/** Arrow keys jump to the nearest target that fits in that direction, so every keyboard move snaps to a slot. */
const keyboardSlots: KeyboardCoordinateGetter = (event, { context: { active, collisionRect, droppableRects, droppableContainers, over } }) => {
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
    // the whole target lies past the dragged copy's centre in that direction
    const ahead = d[0] > 0 ? r.left > cx : d[0] < 0 ? r.left + r.width < cx : d[1] > 0 ? r.top > cy : r.top + r.height < cy
    if (!ahead) continue
    const dx = r.left + r.width / 2 - cx
    const dy = r.top + r.height / 2 - cy
    const along = dx * d[0] + dy * d[1]
    const s = along + 2 * Math.abs(d[0] ? dy : dx)
    if (s < score) [score, best] = [s, r]
  }
  return best && { x: best.left + (best.width - collisionRect.width) / 2, y: best.top + (best.height - collisionRect.height) / 2 }
}

const named = (s?: Spot) => (s && 'name' in s && s.name) || s?.label
const where = (o: Spot) => (o.type === 'token' ? `${o.label}, place ${o.index + 1}` : o.type === 'copy' ? `the place of ${o.label}` : o.label)
const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${named(spot(active))}.`,
  onDragOver: ({ active, over }) => (over ? `${named(spot(active))} is over ${where(spot(over)!)}.` : `${named(spot(active))} is off the board: dropped here, it leaves its row.`),
  onDragEnd: () => undefined,
  onDragCancel: ({ active }) => `${named(spot(active))} put back where it was.`,
}
const screenReaderInstructions = { draggable: 'Press Space to pick it up, the arrow keys to move it between slots, Space to drop it, Escape to cancel.' }

function useDragSensors(keys: KeyboardCoordinateGetter) {
  return useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 4 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: keys }))
}

/** Move a token and say what happened: where it landed, or why it cannot go there. */
function tokenMove(rows: BoardRow[], from: Place, to: Place): [BoardRow[], string] {
  const next = moveToken(rows, from, to)
  if (next === rows) return [rows, 'Cannot move there: the row is full, holds it already or takes another kind.']
  const name = rows.find((r) => r.id === from.row)!.items[from.index]
  const target = next.find((r) => r.id === to.row)!
  return [next, `${name}: ${target.label}, ${target.items.indexOf(name) + 1} of ${target.items.length}.`]
}

/** The Edit button for the page head; the state is shared through the store because the head sits outside the report. */
export function EditToggle() {
  const editing = useEditMode((s) => s.editing)
  const set = useEditMode((s) => s.set)
  return (
    <button type="button" aria-pressed={editing} onClick={() => set(!editing)} className={cn('inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1 text-label focus-visible:outline-2 focus-visible:outline-ring', editing ? 'bg-secondary font-medium text-foreground' : 'text-foreground row-live')}>
      <Pencil className="size-3.5" aria-hidden />
      {editing ? 'Done editing' : 'Edit report'}
    </button>
  )
}

/** For lists that must know which items are switched off (for example to number the rest). */
export function useKept() {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  return { editing: !!ed?.editing, off: (k: string) => !!ed?.draft.off[sec]?.includes(k) }
}

function Editable({ as: Tag = 'span', value, onCommit, className, multiline, label, placeholder }: { as?: ElementType; value: string; onCommit: (v: string) => void; className?: string; multiline?: boolean; label: string; placeholder?: string }) {
  const ref = useRef<HTMLElement>(null)
  // The text lives in the DOM while typing; React only sets it when the stored value changes.
  useLayoutEffect(() => {
    const el = ref.current
    if (el && el.textContent !== value) el.textContent = value
  }, [value])
  return (
    <Tag
      ref={ref}
      role="textbox"
      aria-label={label}
      aria-multiline={multiline || undefined}
      data-ph={placeholder}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      className={cn(className, 'ed-text')}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const t = (e.currentTarget.textContent ?? '').trim()
        if ((t || placeholder) && t !== value) onCommit(t)
        else e.currentTarget.textContent = value
      }}
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key === 'Escape' || (e.key === 'Enter' && !multiline)) {
          e.preventDefault()
          if (e.key === 'Escape') e.currentTarget.textContent = value
          e.currentTarget.blur()
        }
      }}
    />
  )
}

/** A generated sentence or heading. On screen in edit mode it is editable; the data text is the fallback and can be restored. */
export function Ed({ k, text, as = 'span', className }: { k: string; text: string; as?: ElementType; className?: string }) {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  const id = `${sec}/${k}`
  const value = ed?.draft.text[id] ?? text
  const Tag = as
  if (!ed?.editing) return <Tag className={className}>{value}</Tag>
  const edited = id in ed.draft.text
  return (
    <>
      <Editable as={Tag} value={value} className={cn(className, edited && 'ed-edited')} label={`Edit text: ${text.slice(0, 40)}`} onCommit={(v) => ed.setText(id, v, text)} />
      {edited && (
        <button type="button" className="ed-reset no-print" onClick={() => ed.setText(id)} title={`Data text: ${text}`}>
          <RotateCcw className="size-3" aria-hidden /> reset to data
        </button>
      )}
    </>
  )
}

/** The keep checkbox of one item; rows of a table place it by hand in their first cell. */
export function PickBox({ k }: { k: string }) {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  if (!ed?.editing) return null
  return (
    <label className="ed-pick no-print">
      <input type="checkbox" checked={!ed.draft.off[sec]?.includes(k)} onChange={() => ed.toggleItem(sec, k)} aria-label="Keep this item in the report" />
    </label>
  )
}

/** One item of a list: gone from the report when switched off, dimmed with a checkbox while editing. */
export function Kept({ k, as: Tag = 'li', box = true, corner, className, children }: { k: string; as?: 'li' | 'tr' | 'div'; box?: boolean; corner?: boolean; className?: string; children: ReactNode }) {
  const { editing, off } = useKept()
  const isOff = off(k)
  if (isOff && !editing) return null
  if (!editing) return <Tag className={className}>{children}</Tag>
  return (
    <Tag className={cn(className, 'ed-item', corner && 'ed-corner', isOff && 'ed-off')}>
      {box && <PickBox k={k} />}
      {children}
    </Tag>
  )
}

const rateBadge = (r?: { x: number; n: number; hidden?: boolean; unit?: string }) => (r && !r.hidden && r.n > 0 ? `${r.x}/${r.n}${r.unit ? ` ${r.unit}` : ''}` : undefined)

/** A data tile: kept or not like `Kept`; while editing, its grip reorders it in its list or copies its champion, agent or map (`drag`) onto a board row with its x/n. */
export function KeptTile({ k, label, drag, rate, className, children }: { k: string; label: string; drag?: { name: string; kind?: Kind }; rate?: { x: number; n: number; hidden?: boolean; unit?: string }; className?: string; children: ReactNode }) {
  const { editing, off } = useKept()
  const ed = useContext(EditorCtx)
  const list = useContext(ListCtx)
  const section = useContext(SectionCtx)
  const s = useSortable({ id: `tile:${list?.id}:${k}`, data: { type: 'copy', label, name: drag?.name, kind: drag && (drag.kind ?? 'entity'), badge: rateBadge(rate), list: list?.id, keys: list?.keys, section, key: k } satisfies Spot, disabled: !editing || !list })
  const isOff = off(k)
  if (isOff && !editing) return null
  if (!editing) return <li className={className}>{children}</li>
  return (
    <li ref={s.setNodeRef} style={{ transform: Css.Translate.toString(s.transform), transition: s.transition }} className={cn(className, 'ed-item ed-corner', isOff && 'ed-off', s.isDragging && 'ed-dragging')}>
      <button
        type="button"
        ref={s.setActivatorNodeRef}
        className="ed-grab no-print"
        aria-label={`Drag ${label}`}
        title="Drag to move or copy it; a click moves it one place earlier"
        data-name={drag?.name}
        data-kind={drag && (drag.kind ?? 'entity')}
        {...s.attributes}
        {...s.listeners}
        onClick={() => ed && list && earlier(ed, section, list.keys, k, label)}
      >
        <GripVertical className="size-3.5" aria-hidden />
      </button>
      <PickBox k={k} />
      {children}
    </li>
  )
}

/** A click on a tile's grip: one place earlier, the first goes last. For a pointer that cannot drag. */
function earlier(ed: Api, section: string, keys: string[], k: string, label: string) {
  const now = ordered(keys, ed.draft.order?.[section])
  const i = now.indexOf(k)
  if (now.length < 2) return
  const target = now[i === 0 ? now.length - 1 : i - 1]
  const stored = reorderIn(ed.draft.order?.[section], keys, k, target)
  ed.update((d) => ({ ...d, order: { ...d.order, [section]: stored } }))
  const next = ordered(keys, stored)
  ed.say(`${label}: place ${next.indexOf(k) + 1} of ${next.length}.`)
}

/** The tiles of one list in the coach's order (`draft.order[section]`), data order when nothing was moved. */
export function TileList({ children }: { children: ReactNode }) {
  const ed = useContext(EditorCtx)
  const section = useContext(SectionCtx)
  const id = useId()
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<{ k?: string }>[]
  const keys = items.map((c) => c.props.k)
  if (keys.some((k) => k === undefined) || new Set(keys).size !== keys.length) return children
  const sorted = ordered(keys as string[], ed?.draft.order?.[section])
  const byKey = new Map(items.map((c) => [c.props.k, c]))
  return (
    <ListCtx.Provider value={{ id, keys: keys as string[] }}>
      <SortableContext items={sorted.map((k) => `tile:${id}:${k}`)} strategy={rectSortingStrategy}>
        {sorted.map((k) => byKey.get(k))}
      </SortableContext>
    </ListCtx.Provider>
  )
}

/** A champion or agent icon in a data section that copies onto a board row or a map while editing. */
export function DragChip({ name, kind = 'entity', children }: { name: string; kind?: Kind; children: ReactNode }) {
  const ed = useContext(EditorCtx)
  const d = useDraggable({ id: `chip:${useId()}`, data: { type: 'copy', label: name, name, kind } satisfies Spot, disabled: !ed?.editing })
  if (!ed?.editing) return children
  return (
    <button type="button" ref={d.setNodeRef} className="ed-chip" aria-label={`Drag ${name}`} data-name={name} data-kind={kind} {...d.attributes} {...d.listeners}>
      {children}
    </button>
  )
}

/** The sections of one group, in the coach's order; goes inside the cover and after it. */
export function Sections({ group }: { group: Group }) {
  const ed = useContext(EditorCtx)
  const { order, defs } = useContext(OrderCtx)
  if (!ed) return null
  return order(group).map((id) => {
    const hidden = ed.draft.hidden.includes(id)
    if (hidden && !ed.editing) return null
    const own = ed.draft.own[id]
    return (
      <SectionCtx.Provider key={id} value={id}>
        <div className={cn('ed-sec', ed.editing && 'ed-on', hidden && 'ed-off')}>{own ? <OwnView id={id} b={own} /> : defs[id]?.render()}</div>
      </SectionCtx.Provider>
    )
  })
}

function OwnView({ id, b }: { id: string; b: OwnBlock }) {
  const ed = useContext(EditorCtx)!
  const patch = (p: Partial<OwnBlock>) => ed.update((d) => ({ ...d, own: { ...d.own, [id]: { ...d.own[id], ...p } } }))
  const { editing } = ed
  const map = ed.maps?.find((m) => m.id === b.map)
  return (
    <div className="rp-block">
      {editing ? <Editable as="h2" className="rp-h2" value={b.title} label="Block heading" onCommit={(v) => patch({ title: v })} /> : <h2 className="rp-h2">{b.title}</h2>}
      {b.kind === 'note' &&
        (editing ? (
          <Editable as="p" multiline className="ed-note" value={b.text} label="Note text" placeholder="Write a note for the desk" onCommit={(v) => patch({ text: v })} />
        ) : (
          b.text && <p className="ed-note">{b.text}</p>
        ))}
      {b.kind === 'list' && (
        <>
          <ul className="ed-ents">
            {b.items.map((name) => (
              <li key={name}>
                {ed.pool.find((e) => e.name === name)?.icon}
                <span>{name}</span>
                {editing && (
                  <button type="button" className="ed-icon no-print" aria-label={`Remove ${name}`} onClick={() => patch({ items: b.items.filter((x) => x !== name) })}>
                    <X className="size-3.5" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {editing && (
            <div className="no-print mt-2">
              <Select label="Add from this page" value="" any="Add from this page…" options={ed.pool.filter((e) => !b.items.includes(e.name)).map((e) => ({ value: e.name, label: e.name }))} onChange={(v) => v && patch({ items: [...b.items, v] })} />
            </div>
          )}
        </>
      )}
      {b.kind === 'check' && <Checklist b={b} patch={patch} editing={editing} />}
      {b.kind === 'board' && <Board id={id} rows={b.rows ?? []} setRows={(rows) => patch({ rows })} editing={editing} />}
      {b.kind === 'map' && (
        <>
          {map ? (
            <MapDrop block={id} pins={b.pins ?? []} setPins={(pins) => patch({ pins })} editing={editing}>
              {map.node}
            </MapDrop>
          ) : (
            !editing && null
          )}
          {editing && (
            <div className="no-print mt-2">
              <Select label="Map" value={b.map} any="Choose a map…" options={(ed.maps ?? []).map((m) => ({ value: m.id, label: m.label }))} onChange={(v) => patch({ map: v })} />
            </div>
          )}
        </>
      )}
    </div>
  )
}

/** Items to tick at the desk; the boxes print empty or ticked as left on screen. */
function Checklist({ b, patch, editing }: { b: OwnBlock; patch: (p: Partial<OwnBlock>) => void; editing: boolean }) {
  const [next, setNext] = useState('')
  const checked = b.checked ?? []
  const add = () => {
    const t = next.trim()
    if (t && !b.items.includes(t)) patch({ items: [...b.items, t] })
    setNext('')
  }
  return (
    <>
      <ul className="ed-check">
        {b.items.map((t, i) => (
          <li key={t}>
            <input type="checkbox" checked={checked.includes(t)} aria-label={`Done: ${t}`} onChange={() => patch({ checked: checked.includes(t) ? checked.filter((x) => x !== t) : [...checked, t] })} />
            {editing ? (
              <Editable
                value={t}
                label="Checklist item"
                onCommit={(v) => {
                  if (v && !b.items.includes(v)) patch({ items: b.items.map((x, j) => (j === i ? v : x)), checked: checked.map((x) => (x === t ? v : x)) })
                }}
              />
            ) : (
              <span>{t}</span>
            )}
            {editing && (
              <button type="button" className="ed-icon no-print" aria-label={`Remove ${t}`} onClick={() => patch({ items: b.items.filter((x) => x !== t), checked: checked.filter((x) => x !== t) })}>
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <form
          className="ed-line no-print mt-2"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <input className="ed-field min-w-0 flex-1" value={next} onChange={(e) => setNext(e.target.value)} placeholder="Add an item, e.g. confirm side choice" aria-label="New checklist item" />
          <button type="submit" className="ed-btn">
            Add
          </button>
        </form>
      )}
    </>
  )
}

/** A map block's image: champions or agents dropped on it stay where they land, as x and y from 0 to 1. */
function MapDrop({ block, pins, setPins, editing, children }: { block: string; pins: Pin[]; setPins: (p: Pin[]) => void; editing: boolean; children: ReactNode }) {
  const ed = useContext(EditorCtx)!
  const { setNodeRef, isOver } = useDroppable({ id: `mini:${block}`, data: { type: 'mini', block, label: 'the map' } satisfies Spot, disabled: !editing })
  const tap = editing && ed.picked
  return (
    <div
      ref={setNodeRef}
      className={cn('ed-mini mt-2', (isOver || tap) && 'ed-target')}
      // a tap on the map places the icon picked in the tray; dragging does the same
      onClick={(e) => {
        if (!tap || (e.target as Element).closest('.ed-pin')) return
        const r = e.currentTarget.getBoundingClientRect()
        setPins(placePin(pins, ed.picked, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height))
        ed.say(`${ed.picked} placed on the map.`)
        ed.pick('')
      }}
    >
      {children}
      {pins.map((p, i) => (
        <PinIcon key={`${p.name}${i}`} block={block} pin={p} index={i} pins={pins} setPins={setPins} editing={editing} />
      ))}
    </div>
  )
}

function PinIcon({ block, pin, index, pins, setPins, editing }: { block: string; pin: Pin; index: number; pins: Pin[]; setPins: (p: Pin[]) => void; editing: boolean }) {
  const ed = useContext(EditorCtx)!
  const d = useDraggable({ id: `pin:${block}:${index}`, data: { type: 'pin', block, index, name: pin.name, label: pin.name } satisfies Spot, disabled: !editing })
  const icon = [...ed.pool, ...(ed.board?.entity ?? [])].find((e) => e.name === pin.name)?.icon ?? pin.name
  const style = { left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }
  if (!editing) return (
    <span className="ed-pin" style={style}>
      {icon}
    </span>
  )
  // the mouse and a finger drag it; the keyboard nudges it in small steps instead of jumping between slots
  const { onKeyDown: _skip, ...pointer } = d.listeners ?? {}
  return (
    <button
      type="button"
      ref={d.setNodeRef}
      className={cn('ed-pin', d.isDragging && 'ed-dragging')}
      style={style}
      aria-label={`${pin.name} on the map`}
      title="Drag it, or use the arrow keys; Delete removes it"
      {...pointer}
      onKeyDown={(e) => {
        const step = DIRS[e.key]
        if (step) {
          setPins(placePin(pins, pin.name, pin.x + step[0] * 0.02, pin.y + step[1] * 0.02, index))
          ed.say(`${pin.name} moved on the map.`)
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          const box = e.currentTarget.parentElement
          setPins(pins.filter((_, i) => i !== index))
          ed.say(`${pin.name} removed from the map.`)
          // the keyboard stays on the map: another pin, else the block's map choice
          requestAnimationFrame(() => (box?.querySelector<HTMLElement>('.ed-pin') ?? box?.parentElement?.querySelector<HTMLElement>('.no-print button'))?.focus())
        } else return
        e.preventDefault()
      }}
    >
      {icon}
    </button>
  )
}

const reorderRows = (rows: BoardRow[], id: string, by: number) => moveBy(rows.map((r) => r.id), id, by).map((x) => rows.find((r) => r.id === x)!)

/** The planning board: rows of champions, agents or maps the coach fills, orders and moves between rows. */
function Board({ id, rows, setRows, editing }: { id: string; rows: BoardRow[]; setRows: (rows: BoardRow[]) => void; editing: boolean }) {
  const ed = useContext(EditorCtx)!
  const def = ed.board
  const choices = (r: BoardRow) => (r.kind === 'map' ? (def?.map ?? []) : (def?.entity ?? ed.pool))
  const move = (from: Place, to: Place) => {
    const [next, msg] = tokenMove(rows, from, to)
    ed.say(msg)
    if (next === rows) return
    setRows(next)
    focusToken(id, to.row, rows.find((r) => r.id === from.row)!.items[from.index])
  }
  const near = (ri: number, by: number) => {
    for (let j = ri + by; j >= 0 && j < rows.length; j += by) if (rows[j].kind === rows[ri].kind) return rows[j]
    return undefined
  }
  const onKey = (e: React.KeyboardEvent, ri: number, i: number) => {
    const r = rows[ri]
    const from = { row: r.id, index: i }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const to = i + (e.key === 'ArrowLeft' ? -1 : 1)
      if (to >= 0 && to < r.items.length) move(from, { row: r.id, index: to })
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const t = near(ri, e.key === 'ArrowUp' ? -1 : 1)
      if (t) move(from, { row: t.id, index: Math.min(i, t.items.length) })
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      setRows(removeToken(rows, r.id, i))
      ed.say(`${r.items[i]} removed from ${r.label}.`)
      // keep the keyboard in the row: the next name, else the previous, else the row's add box
      const near = r.items[i + 1] ?? r.items[i - 1]
      if (near) focusToken(id, r.id, near)
      else requestAnimationFrame(() => document.querySelector<HTMLElement>(`input[list="${CSS.escape(`dl-${id}-${r.id}`)}"]`)?.focus())
    } else return
    e.preventDefault()
  }
  const patchRow = (rid: string, p: Partial<BoardRow>) => setRows(rows.map((r) => (r.id === rid ? { ...r, ...p } : r)))
  return (
    <div className="ed-board" data-board={id}>
      {editing && <p className="ed-help no-print">Drag a {def?.noun ?? 'name'} to reorder it, move it to another row, or off the board to remove it. Keyboard: focus it, then left and right reorder, up and down change row, Delete removes; or Space picks it up, the arrows move it, Space drops it.</p>}
      {rows.map((r, ri) => (
        <div key={r.id} className="ed-brow">
          <div className="ed-blabel">
            {editing ? <Editable value={r.label} label="Row name" onCommit={(v) => v && patchRow(r.id, { label: v })} /> : <span>{r.label}</span>}
            {editing && (
              <span className="ed-rowbtns no-print">
                <button type="button" className="ed-icon" aria-label={`Move row ${r.label} up`} disabled={ri === 0} onClick={() => setRows(reorderRows(rows, r.id, -1))}>
                  <ChevronUp className="size-3.5" aria-hidden />
                </button>
                <button type="button" className="ed-icon" aria-label={`Move row ${r.label} down`} disabled={ri === rows.length - 1} onClick={() => setRows(reorderRows(rows, r.id, 1))}>
                  <ChevronDown className="size-3.5" aria-hidden />
                </button>
                <button type="button" className="ed-icon" aria-label={`Remove row ${r.label}`} onClick={() => setRows(rows.filter((x) => x.id !== r.id))}>
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </span>
            )}
          </div>
          <TokenRow block={id} r={r} editing={editing} icon={(name) => choices(r).find((e) => e.name === name)?.icon} onKey={(e, i) => onKey(e, ri, i)} onRemove={(i) => setRows(removeToken(rows, r.id, i))} />
          {editing && r.items.length < r.max && <AddToken listId={`dl-${id}-${r.id}`} label={r.label} options={choices(r).filter((e) => !r.items.includes(e.name))} onAdd={(n) => setRows(addToken(rows, r.id, n))} />}
        </div>
      ))}
      {editing && (
        <button type="button" className="ed-btn no-print" onClick={() => setRows([...rows, { id: `row-${crypto.randomUUID().slice(0, 6)}`, label: 'New row', kind: 'entity', max: 5, items: [] }])}>
          <Plus className="size-3.5" aria-hidden /> Row of {def?.noun ?? 'name'}s
        </button>
      )}
    </div>
  )
}

const focusToken = (block: string, row: string, name: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-token="${CSS.escape(`${block}:${row}:${name}`)}"]`)?.focus())

/** One board row: a drop target, its tokens sortable inside it, its empty slots drawn to fill by hand. */
function TokenRow({ block, r, editing, icon, onKey, onRemove }: { block: string; r: BoardRow; editing: boolean; icon: (name: string) => ReactNode; onKey: (e: React.KeyboardEvent, i: number) => void; onRemove: (i: number) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: `row:${block}:${r.id}`, data: { type: 'row', block, row: r.id, label: r.label, kind: r.kind } satisfies Spot, disabled: !editing })
  return (
    <SortableContext items={r.items.map((n) => `tok:${block}:${r.id}:${n}`)} strategy={rectSortingStrategy}>
      <ol ref={setNodeRef} className={cn('ed-tokens', isOver && 'ed-target')} aria-label={r.label} data-kind={r.kind}>
        {r.items.map((name, i) => (
          <Token key={name} block={block} r={r} index={i} name={name} editing={editing} icon={icon(name)} onKey={(e) => onKey(e, i)} onRemove={() => onRemove(i)} />
        ))}
        {Array.from({ length: Math.max(0, r.max - r.items.length) }, (_, i) => (
          <li key={`slot${i}`} className={cn('ed-slot', r.kind === 'map' && 'ed-token-map')} aria-hidden />
        ))}
      </ol>
    </SortableContext>
  )
}

function Token({ block, r, index, name, editing, icon, onKey, onRemove }: { block: string; r: BoardRow; index: number; name: string; editing: boolean; icon: ReactNode; onKey: (e: React.KeyboardEvent) => void; onRemove: () => void }) {
  const s = useSortable({ id: `tok:${block}:${r.id}:${name}`, data: { type: 'token', block, row: r.id, label: r.label, index, name, kind: r.kind } satisfies Spot, disabled: !editing })
  // a list item keeps its role; dnd-kit's button role would break the list
  const { role: _role, ...attributes } = s.attributes
  const badge = r.badges?.[name]
  return (
    <li
      ref={s.setNodeRef}
      style={editing ? { transform: Css.Translate.toString(s.transform), transition: s.transition } : undefined}
      className={cn('ed-token', r.kind === 'map' && 'ed-token-map', s.isDragging && 'ed-dragging')}
      data-token={`${block}:${r.id}:${name}`}
      {...(editing && { ...attributes, ...s.listeners })}
      tabIndex={editing ? 0 : undefined}
      aria-label={editing ? `${name}, ${r.label} ${index + 1} of ${r.items.length}` : undefined}
      onKeyDown={
        editing
          ? (e) => {
              s.listeners?.onKeyDown?.(e)
              // while a keyboard drag runs, the arrows belong to it
              if (!s.active && !e.defaultPrevented) onKey(e)
            }
          : undefined
      }
    >
      {icon}
      <span className="ed-tname">{name}</span>
      {badge && (
        <span className="ed-badge" title={`${badge}: the count on the tile it was copied from`}>
          {badge}
        </span>
      )}
      {editing && (
        <button type="button" tabIndex={-1} className="ed-icon ed-tx no-print" aria-label={`Remove ${name}`} onClick={onRemove}>
          <X className="size-3" aria-hidden />
        </button>
      )}
    </li>
  )
}

/** Search box over the game's list: a full name adds it, Enter takes the first name that starts with the text. */
function AddToken({ listId, label, options, onAdd }: { listId: string; label: string; options: Entity[]; onAdd: (name: string) => void }) {
  const [q, setQ] = useState('')
  // first: Enter, takes the first name starting with the text; false: a choice from the list, exact name only; null: typing
  const pick = (v: string, first: boolean | null) => {
    const t = v.trim().toLowerCase()
    const hit = first === null ? undefined : (options.find((e) => e.name.toLowerCase() === t) ?? (first && t ? options.find((e) => e.name.toLowerCase().startsWith(t)) : undefined))
    if (hit) {
      onAdd(hit.name)
      setQ('')
    } else setQ(v)
  }
  return (
    <span className="ed-add no-print">
      <input
        className="ed-field"
        list={listId}
        value={q}
        placeholder="Add…"
        aria-label={`Add to ${label}`}
        // typing never adds ("Vi" is on the way to "Viego"); choosing from the list does
        onChange={(e) => pick(e.target.value, ((e.nativeEvent as InputEvent).inputType ?? 'insertReplacementText') === 'insertReplacementText' ? false : null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            pick(q, true)
          }
        }}
      />
      <datalist id={listId}>
        {options.map((e) => (
          <option key={e.name} value={e.name} />
        ))}
      </datalist>
    </span>
  )
}

type Props = { game: string; team: string; opponent: string; window?: string; sections: SectionDef[]; pool?: Entity[]; poolLabel?: string; maps?: MapChoice[]; board?: BoardDef; children: ReactNode }

/** Wraps the Paper: the draft store, the outline panel while editing, and the section list the routes render with `Sections`. */
export function ReportEditor(props: Props) {
  const key = makeDraftKey(props.game, props.team, props.opponent, props.window)
  return <Inner key={key} storeKey={key} {...props} />
}

function Inner({ storeKey, game, sections, pool = [], poolLabel = 'items', maps, board, children }: Props & { storeKey: string }) {
  const editing = useEditMode((s) => s.editing)
  const [draft, setDraft] = useState(() => loadDraft(storeKey))
  const [said, say] = useState('')
  const [moving, setMoving] = useState<Spot | null>(null)
  const [picked, pick] = useState('')
  const latest = useRef(draft)
  const layout = useRef<HTMLDivElement>(null)
  const pages = usePageOverflow(layout, editing)
  const sensors = useDragSensors(keyboardSlots)
  // leave edit mode when the report goes away, so the next page starts as a plain report
  useLayoutEffect(() => () => useEditMode.getState().set(false), [])

  const update = (fn: (d: Draft) => Draft) => {
    latest.current = fn(latest.current)
    setDraft(latest.current)
    saveDraft(storeKey, latest.current)
  }
  const defs = Object.fromEntries(sections.map((s) => [s.id, s]))
  const order = (g: Group) =>
    reconcile(
      draft[g],
      sections.filter((s) => s.group === g).map((s) => s.id),
      draft.own,
    )
  const icons = [...pool, ...(board?.entity ?? []), ...(board?.map ?? [])]
  const patchOwn = (id: string, p: Partial<OwnBlock>) => update((d) => ({ ...d, own: { ...d.own, [id]: { ...d.own[id], ...p } } }))
  const rowsOf = (id: string) => latest.current.own[id]?.rows ?? []

  const onDragEnd = ({ active, over, activatorEvent, delta }: DragEndEvent) => {
    setMoving(null)
    const a = spot(active)!
    const o = spot(over)
    const byKeys = activatorEvent instanceof KeyboardEvent
    if (a.type === 'token') {
      const rows = rowsOf(a.block)
      if (!o) {
        // only a drop away from its board removes it; let go over a row that cannot take it, it goes back
        const start = getEventCoordinates(activatorEvent)
        const under = start ? document.elementsFromPoint(start.x + delta.x, start.y + delta.y) : []
        if (!start || under.some((el) => el.closest(`[data-board="${CSS.escape(a.block)}"]`))) return say('Cannot move there: the row is full, holds it already or takes another kind.')
        patchOwn(a.block, { rows: removeToken(rows, a.row, a.index) })
        return say(`${a.name} removed from ${a.label}.`)
      }
      if (o.type !== 'row' && o.type !== 'token') return
      if (o.type === 'token' && o.row === a.row && o.index === a.index) return say(`${a.name} stays in ${a.label}, place ${a.index + 1}.`)
      const to = { row: o.row, index: o.type === 'token' ? o.index : rows.find((r) => r.id === o.row)!.items.length }
      const [next, msg] = tokenMove(rows, { row: a.row, index: a.index }, to)
      say(msg)
      if (next !== rows) {
        patchOwn(a.block, { rows: next })
        if (byKeys) focusToken(a.block, to.row, a.name)
      }
      return
    }
    if (a.type === 'pin') {
      const pins = latest.current.own[a.block]?.pins ?? []
      if (!o) {
        patchOwn(a.block, { pins: pins.filter((_, i) => i !== a.index) })
        return say(`${a.name} removed from the map.`)
      }
    }
    if (!o) return say(`${a.label} put back where it was.`)
    if (o.type === 'mini' && (a.type === 'pin' || a.type === 'copy') && a.name) {
      // a mouse or a finger drops where it points; the keyboard drops where the arrows took the copy, the map's middle
      const start = getEventCoordinates(activatorEvent)
      const r = active.rect.current.translated
      const at = start ? { x: start.x + delta.x, y: start.y + delta.y } : r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      const m = over!.rect
      const x = at ? (at.x - m.left) / m.width : 0.5
      const y = at ? (at.y - m.top) / m.height : 0.5
      const pins = latest.current.own[o.block]?.pins ?? []
      patchOwn(o.block, { pins: placePin(pins, a.name, x, y, a.type === 'pin' ? a.index : undefined) })
      return say(`${a.name} placed on the map.`)
    }
    if (a.type !== 'copy') return
    if (o.type === 'copy' && a.list && a.keys && a.section !== undefined && a.key !== undefined && o.key !== undefined) {
      if (o.key === a.key) return say(`${a.label} stays in place.`)
      const stored = reorderIn(latest.current.order?.[a.section], a.keys, a.key, o.key)
      update((d) => ({ ...d, order: { ...d.order, [a.section!]: stored } }))
      const now = ordered(a.keys, stored)
      return say(`${a.label}: place ${now.indexOf(a.key) + 1} of ${now.length}.`)
    }
    if ((o.type === 'row' || o.type === 'token') && a.name) {
      const rows = rowsOf(o.block)
      const next = addToken(rows, o.row, a.name, o.type === 'token' ? o.index : undefined, a.badge)
      if (next === rows) return say('Cannot move there: the row is full, holds it already or takes another kind.')
      patchOwn(o.block, { rows: next })
      const target = next.find((r) => r.id === o.row)!
      say(`${a.name}: ${target.label}, ${target.items.indexOf(a.name) + 1} of ${target.items.length}.`)
    }
  }

  const api: Api = {
    editing,
    draft,
    update,
    say,
    pool,
    maps,
    board,
    picked,
    pick,
    setText: (id, value, orig) =>
      update((d) => {
        const text = { ...d.text }
        if (value === undefined || value === orig) delete text[id]
        else text[id] = value
        return { ...d, text }
      }),
    toggleItem: (section, k) =>
      update((d) => {
        const cur = d.off[section] ?? []
        return { ...d, off: { ...d.off, [section]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] } }
      }),
  }
  const ghost = moving && 'name' in moving ? moving.name : undefined
  return (
    <EditorCtx.Provider value={api}>
      <OrderCtx.Provider value={{ order, defs }}>
        <DndContext sensors={sensors} collisionDetection={collide} onDragStart={({ active }) => setMoving(spot(active) ?? null)} onDragCancel={() => setMoving(null)} onDragEnd={onDragEnd} accessibility={{ announcements, screenReaderInstructions }}>
          <div ref={layout} className="ed-layout" data-editing={editing || undefined}>
            {editing && <Panel game={game} sections={sections} poolLabel={poolLabel} hasMaps={!!maps?.length} board={board} pages={pages} />}
            {children}
          </div>
          {createPortal(
            <DragOverlay dropAnimation={null}>
              {moving && (
                <div className="ed-ghost">
                  {icons.find((e) => e.name === ghost)?.icon}
                  <span>{ghost ?? moving.label}</span>
                </div>
              )}
            </DragOverlay>,
            document.body,
          )}
        </DndContext>
        <p className="ed-said sr-only" role="status" aria-live="polite">
          {said}
        </p>
      </OrderCtx.Provider>
    </EditorCtx.Provider>
  )
}

const MM = 96 / 25.4
/** The printed page's content box: A4 less the @page margins in index.css (20 mm top, 22 mm bottom, 15 mm sides). */
const PAGE_H = (297 - 42) * MM
const PAGE_W = (210 - 30) * MM
/** The grip strip above a tile's label while editing (`.rp-tile.ed-corner` in report-editor.css); it does not print. */
const EDIT_STRIP = 18

/** Pages that run past one printed page, measured on the sheet while editing. Warning only: nothing moves by itself. */
function usePageOverflow(layout: React.RefObject<HTMLDivElement | null>, editing: boolean) {
  const [pages, setPages] = useState<{ name: string; mm: number }[]>([])
  useEffect(() => {
    const paper = layout.current?.querySelector<HTMLElement>('.paper')
    if (!editing || !paper) return
    const check = () => setPages((cur) => {
      const next = measurePages(paper)
      return JSON.stringify(next) === JSON.stringify(cur) ? cur : next
    })
    const ro = new ResizeObserver(check)
    ro.observe(paper)
    check()
    return () => ro.disconnect()
  }, [layout, editing])
  return editing ? pages : []
}

function measurePages(paper: HTMLElement) {
  const cs = getComputedStyle(paper)
  // shortcut: measured only when the sheet is within 5% of its print width (wide screens); a narrow screen wraps text differently, so it shows no warning
  if (Math.abs(paper.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - PAGE_W) > PAGE_W * 0.05) return []
  // screen-only parts stacked in the flow do not print: editor help, add boxes, hidden sections; controls inside a line or placed on top add nothing
  // the add box of a board row takes a grid row of its own
  const skipped = (el: Element) =>
    [...el.querySelectorAll('.no-print, .ed-sec.ed-off')]
      .filter((x) => !x.parentElement?.closest('.no-print, .ed-sec.ed-off') || !el.contains(x.parentElement.closest('.no-print, .ed-sec.ed-off')))
      .filter((x) => x.matches('.ed-add') || (getComputedStyle(x).position !== 'absolute' && getComputedStyle(x.parentElement!).display === 'block'))
      .reduce((h, x) => h + x.getBoundingClientRect().height, 0) +
    // each row of tiles grows by the grip strip while editing
    [...el.querySelectorAll('.rp-grid')].reduce((h, g) => h + EDIT_STRIP * new Set([...g.querySelectorAll<HTMLElement>(':scope > .ed-corner')].map((t) => t.offsetTop)).size, 0)
  const chunks: { name: string; els: Element[] }[] = []
  const cover = paper.querySelector('.rp-cover')
  if (cover) chunks.push({ name: 'Cover page', els: [cover] })
  for (const sec of paper.querySelectorAll(':scope > .ed-sec:not(.ed-off)')) {
    if (chunks.length < 2 || sec.querySelector(':scope > .rp-page')) chunks.push({ name: `Page ${chunks.length + 1}`, els: [] })
    chunks.at(-1)!.els.push(sec)
  }
  return chunks.flatMap(({ name, els }) => {
    if (!els.length) return []
    const h = els.at(-1)!.getBoundingClientRect().bottom - els[0].getBoundingClientRect().top - els.reduce((t, e) => t + skipped(e), 0)
    return h > PAGE_H ? [{ name, mm: Math.ceil((h - PAGE_H) / MM) }] : []
  })
}

const sectionAnnouncements = (titleOf: (id: string) => string): Announcements => ({
  onDragStart: ({ active }) => `Picked up ${titleOf(String(active.id))}.`,
  onDragOver: ({ active, over }) => (over ? `${titleOf(String(active.id))} is over ${titleOf(String(over.id))}.` : undefined),
  onDragEnd: () => undefined,
  onDragCancel: ({ active }) => `${titleOf(String(active.id))} put back where it was.`,
})

/** One section in the outline: its grip drags it, its arrows move it one step. */
function SectionRow({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const s = useSortable({ id })
  return (
    <li ref={s.setNodeRef} style={{ transform: Css.Translate.toString(s.transform), transition: s.transition }} className={cn('ed-row', s.isDragging && 'ed-lifted')}>
      <button type="button" ref={s.setActivatorNodeRef} className="ed-icon ed-handle" aria-label={`Drag ${title}`} {...s.attributes} {...s.listeners}>
        <GripVertical className="size-3.5" aria-hidden />
      </button>
      {children}
    </li>
  )
}

/** Champions or agents to drag onto the sheet: their pool first; a search reaches every one the app knows. */
function Tray({ label, hasMaps }: { label: string; hasMaps: boolean }) {
  const ed = useContext(EditorCtx)!
  const [q, setQ] = useState('')
  const t = q.trim().toLowerCase()
  const seen = new Set<string>()
  const all = [...ed.pool, ...(ed.board?.entity ?? [])].filter((e) => !seen.has(e.name) && seen.add(e.name))
  const shown = t ? all.filter((e) => e.name.toLowerCase().includes(t)) : ed.pool.length ? ed.pool : all
  const Label = label.replace(/^./, (c) => c.toUpperCase())
  return (
    <section aria-label={`${Label} to drag`}>
      <h3 className="ed-h">{Label} to drag</h3>
      <p className="ed-help">
        Their pool first; search for any other. Drag one onto a board row{hasMaps ? ' or a map, or tap it and then tap a map' : ''}. Keyboard: Space picks it up, the arrows move it, Space drops it.
      </p>
      <input type="search" className="ed-field mb-1.5 w-full" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${label}`} aria-label={`Search ${label}`} />
      <ul className="ed-tray">
        {shown.map((e) => (
          <TrayItem key={e.name} e={e} />
        ))}
      </ul>
      {shown.length === 0 && (
        <p className="ed-help">
          No {label} match "{q}".
        </p>
      )}
    </section>
  )
}

function TrayItem({ e }: { e: Entity }) {
  const ed = useContext(EditorCtx)!
  const d = useDraggable({ id: `tray:${e.name}`, data: { type: 'copy', label: e.name, name: e.name, kind: 'entity' } satisfies Spot })
  const on = ed.picked === e.name
  return (
    <li>
      <button
        type="button"
        ref={d.setNodeRef}
        className={cn('ed-tray-item', d.isDragging && 'ed-dragging')}
        aria-label={e.name}
        title={e.name}
        {...d.attributes}
        aria-pressed={on}
        {...d.listeners}
        onClick={() => {
          ed.pick(on ? '' : e.name)
          ed.say(on ? `${e.name} put back.` : `${e.name} picked: tap a map to place it.`)
        }}
      >
        {e.icon}
      </button>
    </li>
  )
}

const KIND: Record<OwnBlock['kind'], string> = { note: 'Note', list: 'List', map: 'Map', check: 'Checklist', board: 'Board' }

function Panel({ game, sections, poolLabel, hasMaps, board, pages }: { game: string; sections: SectionDef[]; poolLabel: string; hasMaps: boolean; board?: BoardDef; pages: { name: string; mm: number }[] }) {
  const ed = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const { draft, update, say } = ed
  const [after, setAfter] = useState('')
  const [templates, setTemplates] = useState(() => loadTemplates(game))
  const [name, setName] = useState('')
  const sensors = useDragSensors(sortableKeyboardCoordinates)
  const titleOf = (id: string) => sections.find((s) => s.id === id)?.title ?? draft.own[id]?.title ?? id
  const all = [...order('cover'), ...order('later')]
  const groupName = (g: Group) => (g === 'cover' ? 'Cover page' : 'Later pages')
  const sayPlace = (id: string, lists: { cover: string[]; later: string[] }) => {
    const g: Group = lists.cover.includes(id) ? 'cover' : 'later'
    say(`${titleOf(id)}: ${groupName(g)}, ${lists[g].indexOf(id) + 1} of ${lists[g].length}.`)
  }

  const reset = (id: string) =>
    update((d) => {
      const off = { ...d.off }
      delete off[id]
      const order = { ...d.order }
      delete order[id]
      return { ...d, hidden: d.hidden.filter((x) => x !== id), off, order, text: Object.fromEntries(Object.entries(d.text).filter(([k]) => !k.startsWith(`${id}/`))) }
    })
  const toggle = (id: string) => update((d) => ({ ...d, hidden: d.hidden.includes(id) ? d.hidden.filter((x) => x !== id) : [...d.hidden, id] }))
  const add = (kind: OwnBlock['kind']) => {
    const id = `own-${crypto.randomUUID().slice(0, 8)}`
    const group: Group = after && order('cover').includes(after) ? 'cover' : 'later'
    const title = { note: 'Notes', list: `Our ${poolLabel}`, map: 'Map', check: 'Checklist', board: board?.title ?? 'Plan' }[kind]
    const rows = kind === 'board' ? board?.rows.map((r) => ({ ...r, items: [...r.items] })) : undefined
    update((d) => ({ ...d, [group]: insertAfter(order(group), after || undefined, id), own: { ...d.own, [id]: { kind, title, text: '', items: [], map: '', ...(rows && { rows }) } } }))
    setAfter(id)
  }
  const remove = (id: string) =>
    update((d) => {
      const own = { ...d.own }
      delete own[id]
      return { ...d, own, cover: d.cover.filter((x) => x !== id), later: d.later.filter((x) => x !== id) }
    })
  const keepTemplates = (next: Template[]) => {
    setTemplates(next)
    saveTemplates(game, next)
  }
  const save = () => {
    const n = name.trim() || `Template ${templates.length + 1}`
    const layout = { cover: order('cover'), later: order('later'), hidden: draft.hidden, off: draft.off, own: draft.own, order: draft.order }
    keepTemplates([...templates.filter((t) => t.name !== n), { name: n, layout }])
    setName('')
  }
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = String(active.id)
    if (!over || over.id === active.id) return say(`${titleOf(id)} stays where it was.`)
    const lists = { cover: order('cover'), later: order('later') }
    const next = dropSection(lists, id, String(over.id), id in draft.own)
    if (next === lists) return say(`${titleOf(id)} stays on its page: only your own blocks move between the cover and the later pages.`)
    update((d) => ({ ...d, ...next }))
    sayPlace(id, next)
  }

  const rows = (g: Group, heading: string) => (
    <section aria-label={heading}>
      <h3 className="ed-h">{heading}</h3>
      <ul>
        {order(g).map((id, i, list) => {
          const own = draft.own[id]
          // own blocks may cross between the cover and the later pages; data sections stay in their group
          const atStart = i === 0 && !(own && g === 'later')
          const atEnd = i === list.length - 1 && !(own && g === 'cover')
          const step = (by: number) => {
            const lists = { cover: order('cover'), later: order('later') }
            const next = own ? moveAcross(lists, id, by) : { ...lists, [g]: moveBy(lists[g], id, by) }
            update((d) => ({ ...d, ...next }))
            sayPlace(id, next)
          }
          const hidden = draft.hidden.includes(id)
          const t = titleOf(id)
          return (
            <SectionRow key={id} id={id} title={t}>
              <label className="ed-title">
                <input type="checkbox" checked={!hidden} onChange={() => toggle(id)} />
                <span className={cn(hidden && 'text-faint line-through')}>{t}</span>
                {own && <span className="text-faint">{KIND[own.kind].toLowerCase()}</span>}
              </label>
              <button type="button" className="ed-icon" aria-label={`Move ${t} up`} disabled={atStart} onClick={() => step(-1)}>
                <ChevronUp className="size-3.5" aria-hidden />
              </button>
              <button type="button" className="ed-icon" aria-label={`Move ${t} down`} disabled={atEnd} onClick={() => step(1)}>
                <ChevronDown className="size-3.5" aria-hidden />
              </button>
              {own ? (
                <button type="button" className="ed-icon" aria-label={`Remove ${t}`} onClick={() => remove(id)}>
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              ) : (
                <button type="button" className="ed-icon" aria-label={`Reset ${t} to data`} title="Reset this section: show it, keep all items, restore edited text" onClick={() => reset(id)}>
                  <RotateCcw className="size-3.5" aria-hidden />
                </button>
              )}
            </SectionRow>
          )
        })}
      </ul>
    </section>
  )

  return (
    <aside className="ed-panel no-print" aria-label="Report editor">
      <h2 className="ed-title-lg">Edit report</h2>
      <p className="ed-help">Click a sentence on the page to change it; its x/n stays. Drag a section by its grip or use the arrows to reorder. Your draft is saved in this browser for this team, opponent and window.</p>
      {pages.map((p) => (
        <p key={p.name} className="ed-overflow" role="status">
          {p.name} runs about {p.mm} mm past one printed page, so the rest prints on another page. Hide an item or move a block to fix it.
        </p>
      ))}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} accessibility={{ announcements: sectionAnnouncements(titleOf), screenReaderInstructions }}>
        <SortableContext items={all} strategy={verticalListSortingStrategy}>
          {rows('cover', 'Cover page')}
          {rows('later', 'Later pages')}
        </SortableContext>
      </DndContext>
      <Tray label={poolLabel} hasMaps={hasMaps} />
      <section aria-label="Add block">
        <h3 className="ed-h">Add block</h3>
        <label className="ed-line">
          <span>After</span>
          <Select label="After" value={after} any="End of the report" options={all.map((id) => ({ value: id, label: titleOf(id) }))} onChange={setAfter} />
        </label>
        <div className="ed-btns">
          <button type="button" className="ed-btn" onClick={() => add('note')}>
            <Plus className="size-3.5" aria-hidden /> Note
          </button>
          <button type="button" className="ed-btn" onClick={() => add('list')}>
            <Plus className="size-3.5" aria-hidden /> List of {poolLabel}
          </button>
          <button type="button" className="ed-btn" onClick={() => add('check')}>
            <Plus className="size-3.5" aria-hidden /> Checklist
          </button>
          {hasMaps && (
            <button type="button" className="ed-btn" onClick={() => add('map')}>
              <Plus className="size-3.5" aria-hidden /> Map
            </button>
          )}
          {board && (
            <button type="button" className="ed-btn" onClick={() => add('board')}>
              <Plus className="size-3.5" aria-hidden /> {board.title}
            </button>
          )}
        </div>
      </section>
      <section aria-label="Templates">
        <h3 className="ed-h">Templates</h3>
        <p className="ed-help">A template keeps sections, order, own blocks and kept items, not edited text.</p>
        <form
          className="ed-line"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <input className="ed-field min-w-0 flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Template name" aria-label="Template name" />
          <button type="submit" className="ed-btn">
            Save current
          </button>
        </form>
        <ul>
          {templates.map((t) => (
            <li key={t.name} className="ed-row">
              <span className="ed-title">{t.name}</span>
              <button type="button" className="ed-btn" onClick={() => update((d) => ({ ...d, ...t.layout }))}>
                Apply
              </button>
              <button type="button" className="ed-icon" aria-label={`Delete template ${t.name}`} onClick={() => keepTemplates(templates.filter((x) => x.name !== t.name))}>
                <Trash2 className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {templates.length === 0 && <p className="ed-help">No template saved yet.</p>}
      </section>
      <button
        type="button"
        className="ed-btn"
        onClick={() => {
          if (confirm('Reset all: sections, order, own blocks, kept items and edited text go back to the data version?')) update(() => emptyDraft())
        }}
      >
        <RotateCcw className="size-3.5" aria-hidden /> Reset all
      </button>
    </aside>
  )
}
