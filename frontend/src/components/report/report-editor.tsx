import './report-editor.css'
import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  useDraggable,
  useDroppable,
} from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS as Css, getEventCoordinates } from '@dnd-kit/utilities'
import { GripVertical, Pencil, Plus, RotateCcw, X } from 'lucide-react'
import {
  Children,
  type ElementType,
  type ReactElement,
  type ReactNode,
  isValidElement,
  useContext,
  useId,
  useLayoutEffect,
  useState,
} from 'react'
import { createPortal, flushSync } from 'react-dom'
import {
  type OwnBlock,
  draftKey as makeDraftKey,
  ordered,
  reconcile,
  reorderIn,
  COLS,
  insertAfter,
  useEditMode,
} from '@/lib/report/report-store'
import type { Share } from '@/api/generated'
import { live } from '@/lib/stats/shapes'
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
  useDragSensors,
} from './dnd'
import { planDrop } from './drop-plan'
import { OwnView, Editable } from './own-blocks'
import { Panel } from './panel'
import { useDraft } from './use-draft'
import { newId, SectionFrame } from './section-frame'
import { addOwnBlock, newBlockTitle, toggleHidden } from '@/lib/report/draft-ops'
import { stillMotion } from '@/lib/app/motion'

export function EditToggle() {
  const editing = useEditMode((s) => s.editing)
  const set = useEditMode((s) => s.set)
  const flip = () => set(!editing)
  const toggle = () =>
    'startViewTransition' in document && !stillMotion()
      ? document.startViewTransition(() => flushSync(flip))
      : flip()
  return (
    <button
      type="button"
      aria-pressed={editing}
      onClick={toggle}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-label border-input transition-colors hover:border-brand hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring',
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
  const off = !!ed.draft.off[sec]?.includes(k)
  return (
    <button
      type="button"
      className="ed-pick no-print"
      aria-pressed={off}
      aria-label={off ? 'Put this item back' : 'Take this item off'}
      onClick={() => ed.toggleItem(sec, k)}
    >
      {off ? <Plus className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
    </button>
  )
}

const rateBadge = (r?: Share, unit?: string) =>
  live(r) ? `${r.count} of ${r.total}${unit ? ` ${unit}` : ''}` : undefined

type KeptTileProps = {
  k: string
  label: string
  drag?: { name: string; kind?: Kind }
  rate?: Share
  unit?: string
  className?: string
  children: ReactNode
}

export function KeptTile({ k, label, drag, rate, unit, className, children }: KeptTileProps) {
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
      badge: rateBadge(rate, unit),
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

const still = () => null

// The sheet: a six-column page every section takes a share of.
export function Sections() {
  const ed = useContext(EditorCtx)
  const { order, defs } = useContext(OrderCtx)
  const { setNodeRef, isOver } = useDroppable({
    id: 'sheet',
    data: { type: 'sheet', label: 'the sheet' } satisfies Spot,
    disabled: !ed?.editing,
  })
  if (!ed) return null
  const { draft, editing } = ed
  return (
    <SortableContext items={order.map((id) => `section:${id}`)} strategy={still}>
      <div ref={setNodeRef} className={cn('rp-sheet', editing && isOver && 'ed-target')}>
        {order.map((id) => {
          const own = draft.own[id]
          const def = defs[id]
          return (
            <SectionCtx.Provider key={id} value={id}>
              <SectionFrame
                id={id}
                title={(own?.title ?? def?.title) || 'Block'}
                size={draft.size[id] ?? def?.size ?? COLS}
              >
                {own ? (
                  <OwnView id={id} b={own} BoardView={Board} MapDropView={MapDrop} />
                ) : (
                  def?.render()
                )}
              </SectionFrame>
            </SectionCtx.Provider>
          )
        })}
        {editing && order.length === 0 && (
          <p className="ed-empty no-print">An empty sheet. Drag a block here, or click one.</p>
        )}
      </div>
    </SortableContext>
  )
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

type Corners = { left: number; top: number; width: number; height: number }

const centerOf = (box: Corners | null) =>
  box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : undefined

const isOverBoard = (point: { x: number; y: number }, block: string) =>
  document
    .elementsFromPoint(point.x, point.y)
    .some((el) => el.closest(`[data-board="${CSS.escape(block)}"]`))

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
  const [said, say] = useState('')
  const { draft, update, ...history } = useDraft(storeKey, editing, say)
  const [moving, setMoving] = useState<Spot | null>(null)
  const [picked, pick] = useState('')
  const sensors = useDragSensors(keyboardSlots)
  useLayoutEffect(() => () => useEditMode.getState().set(false), [])

  const defs = Object.fromEntries(sections.map((s) => [s.id, s]))
  const known = sections.map((s) => s.id)
  const order = reconcile(draft.sections, known, draft.own).filter(
    (id) => !draft.hidden.includes(id),
  )
  // hidden sections keep their place in the stored order
  const setOrder = (shown: string[]) =>
    update((d) => ({ ...d, sections: [...shown, ...d.hidden.filter((id) => known.includes(id))] }))
  const add = (a: { kind?: OwnBlock['kind']; section?: string }, before?: string) => {
    const at = before ? order.indexOf(before) : order.length
    const after = order[at - 1]
    const put = (list: string[], id: string) =>
      at === 0 ? [id, ...list] : insertAfter(list, after, id)
    if (a.section) {
      const id = a.section
      update((d) => ({ ...toggleHidden(d, id), sections: put(order, id) }))
      return
    }
    if (!a.kind) return
    const kind = a.kind
    const id = newId()
    update((d) => ({
      ...addOwnBlock(d, {
        id,
        kind,
        title: newBlockTitle(kind, { poolLabel, boardTitle: board?.title }),
        after,
        placed: order,
        rows: board?.rows,
      }),
      sections: put(order, id),
    }))
  }
  const icons = [...pool, ...(board?.entity ?? []), ...(board?.map ?? [])]
  const patchOwn = (id: string, p: Partial<OwnBlock>) =>
    update((d) => ({ ...d, own: { ...d.own, [id]: { ...d.own[id], ...p } } }))

  const onDragEnd = ({ active, over, activatorEvent, delta }: DragEndEvent) => {
    setMoving(null)
    const a = spot(active)
    if (!a) return
    const start = getEventCoordinates(activatorEvent)
    const point = start && { x: start.x + delta.x, y: start.y + delta.y }
    const result = planDrop(a, spot(over), {
      state: { ...draft, sections: order },
      byKeys: activatorEvent instanceof KeyboardEvent,
      leftBoard: (block) => !!point && !isOverBoard(point, block),
      miniAt: () => point ?? centerOf(active.rect.current.translated),
      miniBox: over?.rect ?? { left: 0, top: 0, width: 1, height: 1 },
    })
    if (!result) return
    if (result.say) say(result.say)
    const { own, order: items, focus } = result
    if (own) patchOwn(own.block, own.patch)
    if (items) update((d) => ({ ...d, order: { ...d.order, [items.section]: items.stored } }))
    if (result.sections) setOrder(result.sections)
    if (result.add) add(result.add.spot, result.add.before)
    if (focus) focusToken(focus.block, focus.row, focus.name)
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
    ...history,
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
          <div className="ed-layout" data-editing={editing || undefined}>
            {editing && (
              <Panel
                game={game}
                sections={sections}
                poolLabel={poolLabel}
                hasMaps={!!maps?.length}
                board={board}
                onAdd={add}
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
