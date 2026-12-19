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
  draftKey as makeDraftKey,
  loadDraft,
  ordered,
  reconcile,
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
  useDragSensors,
} from './dnd'
import { planDrop } from './drop-plan'
import { OwnView, Editable } from './own-blocks'
import { Panel } from './panel'
import { usePageOverflow } from './page-overflow'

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

  const onDragEnd = ({ active, over, activatorEvent, delta }: DragEndEvent) => {
    setMoving(null)
    const a = spot(active)
    if (!a) return
    const start = getEventCoordinates(activatorEvent)
    const point = start && { x: start.x + delta.x, y: start.y + delta.y }
    const result = planDrop(a, spot(over), {
      state: latest.current,
      byKeys: activatorEvent instanceof KeyboardEvent,
      leftBoard: (block) => !!point && !isOverBoard(point, block),
      miniAt: () => point ?? centerOf(active.rect.current.translated),
      miniBox: over?.rect ?? { left: 0, top: 0, width: 1, height: 1 },
    })
    if (!result) return
    if (result.say) say(result.say)
    const { own, order, focus } = result
    if (own) patchOwn(own.block, own.patch)
    if (order) update((d) => ({ ...d, order: { ...d.order, [order.section]: order.stored } }))
    if (focus) focusToken(focus.block, focus.row, focus.name)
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
