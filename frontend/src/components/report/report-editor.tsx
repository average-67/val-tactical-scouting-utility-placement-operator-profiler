import './report-editor.css'
import { DndContext, type DragEndEvent, DragOverlay, useDraggable } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS as Css, getEventCoordinates } from '@dnd-kit/utilities'
import { GripVertical, Pencil, RotateCcw } from 'lucide-react'
import {
  Children,
  type ElementType,
  type ReactElement,
  type ReactNode,
  isValidElement,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal, flushSync } from 'react-dom'
import {
  type Draft,
  type Group,
  type OwnBlock,
  addToken,
  draftKey as makeDraftKey,
  loadDraft,
  ordered,
  placePin,
  reconcile,
  removeToken,
  reorderIn,
  saveDraft,
  useEditMode,
} from '@/lib/report/report-store'
import { live } from '@/lib/stats/rate'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import { Board, MapDrop } from './board'
import {
  collide,
  EditorCtx,
  focusToken,
  keyboardSlots,
  ListCtx,
  OrderCtx,
  SectionCtx,
  spot,
  type Api,
  type BoardDef,
  type Entity,
  type Kind,
  type MapChoice,
  type SectionDef,
  type Spot,
  announcements,
  screenReaderInstructions,
  tokenMove,
  useDragSensors,
} from './dnd'
import { OwnView, Editable } from './own-blocks'
import { Panel } from './panel'
import { usePageOverflow } from './page-overflow'

export { draftKey } from '@/lib/report/report-store'

export function EditToggle() {
  const editing = useEditMode((s) => s.editing)
  const set = useEditMode((s) => s.set)
  const flip = () => set(!editing)
  const toggle = () =>
    'startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? document.startViewTransition(() => flushSync(flip))
      : flip()
  return (
    <button
      type="button"
      aria-pressed={editing}
      onClick={toggle}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1 text-label focus-visible:outline-2 focus-visible:outline-ring',
        editing ? 'bg-secondary font-medium text-foreground' : 'text-foreground row-live',
      )}
    >
      <Pencil className="size-3.5" aria-hidden />
      {editing ? 'Done editing' : 'Edit report'}
    </button>
  )
}

function useKept() {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  return { editing: !!ed?.editing, off: (k: string) => !!ed?.draft.off[sec]?.includes(k) }
}

type EdProps = {
  k: string
  text: string
  as?: ElementType
  className?: string
}

export function Ed({ k, text, as = 'span', className }: EdProps) {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  const id = `${sec}/${k}`
  const value = ed?.draft.text[id] ?? text
  const Tag = as
  if (!ed?.editing) return <Tag className={className}>{value}</Tag>
  const edited = id in ed.draft.text
  return (
    <>
      <Editable
        as={Tag}
        value={value}
        className={cn(className, edited && 'ed-edited')}
        label={`Edit text: ${text.slice(0, 40)}`}
        onCommit={(v) => ed.setText(id, v, text)}
      />
      {edited && (
        <Tip tip={`Data text: ${text}`}>
          <button type="button" className="ed-reset no-print" onClick={() => ed.setText(id)}>
            <RotateCcw className="size-3" aria-hidden /> reset to data
          </button>
        </Tip>
      )}
    </>
  )
}

type PickBoxProps = { k: string }

function PickBox({ k }: PickBoxProps) {
  const ed = useContext(EditorCtx)
  const sec = useContext(SectionCtx)
  if (!ed?.editing) return null
  return (
    <label className="ed-pick no-print">
      <input
        type="checkbox"
        checked={!ed.draft.off[sec]?.includes(k)}
        onChange={() => ed.toggleItem(sec, k)}
        aria-label="Keep this item in the report"
      />
    </label>
  )
}

type KeptProps = {
  k: string
  as?: 'li' | 'tr' | 'div'
  box?: boolean
  corner?: boolean
  className?: string
  children: ReactNode
}

export function Kept({ k, as: Tag = 'li', box = true, corner, className, children }: KeptProps) {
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

type RateBadgeProps = { x: number; n: number; hidden?: boolean; unit?: string }

const rateBadge = (r?: RateBadgeProps) =>
  r && live({ hidden: false, ...r }) ? `${r.x}/${r.n}${r.unit ? ` ${r.unit}` : ''}` : undefined

type KeptTileProps = {
  k: string
  label: string
  drag?: { name: string; kind?: Kind }
  rate?: { x: number; n: number; hidden?: boolean; unit?: string }
  className?: string
  children: ReactNode
}

export function KeptTile({ k, label, drag, rate, className, children }: KeptTileProps) {
  const { editing, off } = useKept()
  const ed = useContext(EditorCtx)
  const list = useContext(ListCtx)
  const section = useContext(SectionCtx)
  const s = useSortable({
    id: `tile:${list?.id}:${k}`,
    data: {
      type: 'copy',
      label,
      name: drag?.name,
      kind: drag && (drag.kind ?? 'entity'),
      badge: rateBadge(rate),
      list: list?.id,
      keys: list?.keys,
      section,
      key: k,
    } satisfies Spot,
    disabled: !editing || !list,
  })
  const isOff = off(k)
  if (isOff && !editing) return null
  if (!editing) return <li className={className}>{children}</li>
  return (
    <li
      ref={s.setNodeRef}
      style={{ transform: Css.Translate.toString(s.transform), transition: s.transition }}
      className={cn(
        className,
        'ed-item ed-corner',
        isOff && 'ed-off',
        s.isDragging && 'ed-dragging',
      )}
    >
      <Tip tip="Drag to move or copy it; a click moves it one place earlier">
        <button
          type="button"
          ref={s.setActivatorNodeRef}
          className="ed-grab no-print"
          aria-label={`Drag ${label}`}
          data-name={drag?.name}
          data-kind={drag && (drag.kind ?? 'entity')}
          {...s.attributes}
          {...s.listeners}
          onClick={() => ed && list && earlier(ed, section, list.keys, k, label)}
        >
          <GripVertical className="size-3.5" aria-hidden />
        </button>
      </Tip>
      <PickBox k={k} />
      {children}
    </li>
  )
}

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

type TileListProps = { children: ReactNode }

export function TileList({ children }: TileListProps) {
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

type DragChipProps = {
  name: string
  kind?: Kind
  children: ReactNode
}

export function DragChip({ name, kind = 'entity', children }: DragChipProps) {
  const ed = useContext(EditorCtx)
  const d = useDraggable({
    id: `chip:${useId()}`,
    data: { type: 'copy', label: name, name, kind } satisfies Spot,
    disabled: !ed?.editing,
  })
  if (!ed?.editing) return children
  return (
    <button
      type="button"
      ref={d.setNodeRef}
      className="ed-chip"
      aria-label={`Drag ${name}`}
      data-name={name}
      data-kind={kind}
      {...d.attributes}
      {...d.listeners}
    >
      {children}
    </button>
  )
}

type SectionsProps = { group: Group }

export function Sections({ group }: SectionsProps) {
  const ed = useContext(EditorCtx)
  const { order, defs } = useContext(OrderCtx)
  if (!ed) return null
  return order(group).map((id) => {
    const hidden = ed.draft.hidden.includes(id)
    if (hidden && !ed.editing) return null
    const own = ed.draft.own[id]
    return (
      <SectionCtx.Provider key={id} value={id}>
        <div className={cn('ed-sec', ed.editing && 'ed-on', hidden && 'ed-off')}>
          {own ? (
            <OwnView id={id} b={own} BoardView={Board} MapDropView={MapDrop} />
          ) : (
            defs[id]?.render()
          )}
        </div>
      </SectionCtx.Provider>
    )
  })
}

type Props = {
  game: string
  team: string
  opponent: string | null
  window?: string
  sections: SectionDef[]
  pool?: Entity[]
  poolLabel?: string
  maps?: MapChoice[]
  board?: BoardDef
  children: ReactNode
}

export function ReportEditor(props: Props) {
  const key = makeDraftKey(props.game, props.team, props.opponent, props.window)
  return <Inner key={key} storeKey={key} {...props} />
}

function Inner({
  storeKey,
  game,
  sections,
  pool = [],
  poolLabel = 'items',
  maps,
  board,
  children,
}: Props & { storeKey: string }) {
  const editing = useEditMode((s) => s.editing)
  const [draft, setDraft] = useState(() => loadDraft(storeKey))
  const [said, say] = useState('')
  const [saved, keep] = useState(true)
  const [moving, setMoving] = useState<Spot | null>(null)
  const [picked, pick] = useState('')
  const latest = useRef(draft)
  const layout = useRef<HTMLDivElement>(null)
  const pages = usePageOverflow(layout, editing)
  const sensors = useDragSensors(keyboardSlots)
  useLayoutEffect(() => () => useEditMode.getState().set(false), [])

  const update = (fn: (d: Draft) => Draft) => {
    latest.current = fn(latest.current)
    setDraft(latest.current)
    keep(saveDraft(storeKey, latest.current))
  }
  const defs = Object.fromEntries(sections.map((s) => [s.id, s]))
  const order = (g: Group) =>
    reconcile(
      draft[g],
      sections.filter((s) => s.group === g).map((s) => s.id),
      draft.own,
    )
  const icons = [...pool, ...(board?.entity ?? []), ...(board?.map ?? [])]
  const patchOwn = (id: string, p: Partial<OwnBlock>) =>
    update((d) => ({ ...d, own: { ...d.own, [id]: { ...d.own[id], ...p } } }))
  const rowsOf = (id: string) => latest.current.own[id]?.rows ?? []

  const onDragEnd = ({ active, over, activatorEvent, delta }: DragEndEvent) => {
    setMoving(null)
    const a = spot(active)!
    const o = spot(over)
    const byKeys = activatorEvent instanceof KeyboardEvent
    if (a.type === 'token') {
      const rows = rowsOf(a.block)
      if (!o) {
        const start = getEventCoordinates(activatorEvent)
        const under = start ? document.elementsFromPoint(start.x + delta.x, start.y + delta.y) : []
        if (!start || under.some((el) => el.closest(`[data-board="${CSS.escape(a.block)}"]`)))
          return say('Cannot move there: the row is full, holds it already or takes another kind.')
        patchOwn(a.block, { rows: removeToken(rows, a.row, a.index) })
        return say(`${a.name} removed from ${a.label}.`)
      }
      if (o.type !== 'row' && o.type !== 'token') return
      if (o.type === 'token' && o.row === a.row && o.index === a.index)
        return say(`${a.name} stays in ${a.label}, place ${a.index + 1}.`)
      const to = {
        row: o.row,
        index: o.type === 'token' ? o.index : rows.find((r) => r.id === o.row)!.items.length,
      }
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
      const start = getEventCoordinates(activatorEvent)
      const r = active.rect.current.translated
      const at = start
        ? { x: start.x + delta.x, y: start.y + delta.y }
        : r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      const m = over!.rect
      const x = at ? (at.x - m.left) / m.width : 0.5
      const y = at ? (at.y - m.top) / m.height : 0.5
      const pins = latest.current.own[o.block]?.pins ?? []
      patchOwn(o.block, {
        pins: placePin(pins, a.name, x, y, a.type === 'pin' ? a.index : undefined),
      })
      return say(`${a.name} placed on the map.`)
    }
    if (a.type !== 'copy') return
    if (
      o.type === 'copy' &&
      a.list &&
      a.keys &&
      a.section !== undefined &&
      a.key !== undefined &&
      o.key !== undefined
    ) {
      if (o.key === a.key) return say(`${a.label} stays in place.`)
      const stored = reorderIn(latest.current.order?.[a.section], a.keys, a.key, o.key)
      update((d) => ({ ...d, order: { ...d.order, [a.section!]: stored } }))
      const now = ordered(a.keys, stored)
      return say(`${a.label}: place ${now.indexOf(a.key) + 1} of ${now.length}.`)
    }
    if ((o.type === 'row' || o.type === 'token') && a.name) {
      const rows = rowsOf(o.block)
      const next = addToken(rows, o.row, a.name, o.type === 'token' ? o.index : undefined, a.badge)
      if (next === rows)
        return say('Cannot move there: the row is full, holds it already or takes another kind.')
      patchOwn(o.block, { rows: next })
      const target = next.find((r) => r.id === o.row)!
      say(
        `${a.name}: ${target.label}, ${target.items.indexOf(a.name) + 1} of ${target.items.length}.`,
      )
    }
  }

  const api: Api = {
    editing,
    draft,
    update,
    say,
    saved,
    keep,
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
        return {
          ...d,
          off: { ...d.off, [section]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] },
        }
      }),
  }
  const ghost = moving && 'name' in moving ? moving.name : undefined
  return (
    <EditorCtx.Provider value={api}>
      <OrderCtx.Provider value={{ order, defs }}>
        <DndContext
          sensors={sensors}
          collisionDetection={collide}
          onDragStart={({ active }) => setMoving(spot(active) ?? null)}
          onDragCancel={() => setMoving(null)}
          onDragEnd={onDragEnd}
          accessibility={{ announcements, screenReaderInstructions }}
        >
          <div ref={layout} className="ed-layout" data-editing={editing || undefined}>
            {editing && (
              <Panel
                game={game}
                sections={sections}
                poolLabel={poolLabel}
                hasMaps={!!maps?.length}
                board={board}
                pages={pages}
              />
            )}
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

export type { SectionDef, Entity, MapChoice, BoardDef } from './dnd'
