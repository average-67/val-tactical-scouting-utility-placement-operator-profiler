import { closestCenter, DndContext, useDraggable, type DragEndEvent } from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS as Css } from '@dnd-kit/utilities'
import { ChevronDown, ChevronUp, GripVertical, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { type ReactNode, useContext, useRef, useState } from 'react'
import {
  type Group,
  type OwnBlock,
  ReportBlockKind,
  dropSection,
  emptyDraft,
  insertAfter,
  moveAcross,
  moveBy,
} from '@/lib/report/report-store'
import { capitalise } from '@/lib/text/format'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import { Select } from '@/components/filters/filter-panel'
import { useTemplates } from './use-templates'
import {
  EditorCtx,
  OrderCtx,
  type BoardDef,
  type Entity,
  type SectionDef,
  type Spot,
  screenReaderInstructions,
  sectionAnnouncements,
  useDragSensors,
} from './dnd'

type SectionRowProps = { id: string; title: string; children: ReactNode }

function SectionRow({ id, title, children }: SectionRowProps) {
  const s = useSortable({ id })
  return (
    <li
      ref={s.setNodeRef}
      style={{ transform: Css.Translate.toString(s.transform), transition: s.transition }}
      className={cn('ed-row', s.isDragging && 'ed-lifted')}
    >
      <button
        type="button"
        ref={s.setActivatorNodeRef}
        className="ed-icon ed-handle"
        aria-label={`Drag ${title}`}
        {...s.attributes}
        {...s.listeners}
      >
        <GripVertical className="size-3.5" aria-hidden />
      </button>
      {children}
    </li>
  )
}

type TrayProps = { label: string; hasMaps: boolean }

function Tray({ label, hasMaps }: TrayProps) {
  const ed = useContext(EditorCtx)!
  const [q, setQ] = useState('')
  const t = q.trim().toLowerCase()
  const seen = new Set<string>()
  const all = [...ed.pool, ...(ed.board?.entity ?? [])].filter(
    (e) => !seen.has(e.name) && seen.add(e.name),
  )
  const shown = t
    ? all.filter((e) => e.name.toLowerCase().includes(t))
    : ed.pool.length
      ? ed.pool
      : all
  const Label = capitalise(label)
  return (
    <section aria-label={`${Label} to drag`}>
      <h3 className="ed-h">{Label} to drag</h3>
      <p className="ed-help">
        Their pool first; search for any other. Drag one onto a board row
        {hasMaps ? ' or a map, or tap it and then tap a map' : ''}. Keyboard: Space picks it up, the
        arrows move it, Space drops it.
      </p>
      <input
        type="search"
        className="ed-field mb-1.5 w-full"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={`Search ${label}`}
        aria-label={`Search ${label}`}
      />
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

type TrayItemProps = { e: Entity }

function TrayItem({ e }: TrayItemProps) {
  const ed = useContext(EditorCtx)!
  const d = useDraggable({
    id: `tray:${e.name}`,
    data: { type: 'copy', label: e.name, name: e.name, kind: 'entity' } satisfies Spot,
  })
  const on = ed.picked === e.name
  return (
    <li>
      <Tip tip={e.name}>
        <button
          type="button"
          ref={d.setNodeRef}
          className={cn('ed-tray-item', d.isDragging && 'ed-dragging')}
          aria-label={e.name}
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
      </Tip>
    </li>
  )
}

const KIND: Record<OwnBlock['kind'], string> = {
  note: 'Note',
  list: 'List',
  map: 'Map',
  check: 'Checklist',
  board: 'Board',
}

type PanelProps = {
  game: string
  sections: SectionDef[]
  poolLabel: string
  hasMaps: boolean
  board?: BoardDef
  pages: { name: string; mm: number }[]
}

export function Panel({ game, sections, poolLabel, hasMaps, board, pages }: PanelProps) {
  const ed = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const { draft, update, say } = ed
  const [after, setAfter] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const {
    templates,
    name,
    setName,
    save,
    apply,
    remove: removeTemplate,
    undoApply,
    applied,
  } = useTemplates({ game, draft, update, say, keep: ed.keep, order })
  const sensors = useDragSensors(sortableKeyboardCoordinates)
  const titleOf = (id: string) =>
    sections.find((s) => s.id === id)?.title ?? draft.own[id]?.title ?? id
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
      return {
        ...d,
        hidden: d.hidden.filter((x) => x !== id),
        off,
        order,
        text: Object.fromEntries(Object.entries(d.text).filter(([k]) => !k.startsWith(`${id}/`))),
      }
    })
  const toggle = (id: string) =>
    update((d) => ({
      ...d,
      hidden: d.hidden.includes(id) ? d.hidden.filter((x) => x !== id) : [...d.hidden, id],
    }))
  const add = (kind: ReportBlockKind) => {
    const id = `own-${crypto.randomUUID().slice(0, 8)}`
    const group: Group = after && order('cover').includes(after) ? 'cover' : 'later'
    const title = {
      note: 'Notes',
      list: `Our ${poolLabel}`,
      map: 'Map',
      check: 'Checklist',
      board: board?.title ?? 'Plan',
    }[kind]
    const rows =
      kind === ReportBlockKind.board
        ? board?.rows.map((r) => ({ ...r, items: [...r.items] }))
        : undefined
    update((d) => ({
      ...d,
      [group]: insertAfter(order(group), after || undefined, id),
      own: { ...d.own, [id]: { kind, title, text: '', items: [], map: '', ...(rows && { rows }) } },
    }))
    setAfter(id)
  }
  const remove = (id: string) =>
    update((d) => {
      const own = { ...d.own }
      delete own[id]
      return {
        ...d,
        own,
        cover: d.cover.filter((x) => x !== id),
        later: d.later.filter((x) => x !== id),
      }
    })
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = String(active.id)
    if (!over || over.id === active.id) return say(`${titleOf(id)} stays where it was.`)
    const lists = { cover: order('cover'), later: order('later') }
    const next = dropSection(lists, id, String(over.id), id in draft.own)
    if (next === lists)
      return say(
        `${titleOf(id)} stays on its page: only your own blocks move between the cover and the later pages.`,
      )
    update((d) => ({ ...d, ...next }))
    sayPlace(id, next)
  }

  const rows = (g: Group, headingText: string) => (
    <section aria-label={headingText}>
      <h3 className="ed-h">{headingText}</h3>
      <ul>
        {order(g).map((id, i, list) => {
          const own = draft.own[id]
          const atStart = i === 0 && !(own && g === 'later')
          const atEnd = i === list.length - 1 && !(own && g === 'cover')
          const step = (by: number) => {
            const lists = { cover: order('cover'), later: order('later') }
            const next = own
              ? moveAcross(lists, id, by)
              : { ...lists, [g]: moveBy(lists[g], id, by) }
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
              <button
                type="button"
                className="ed-icon"
                aria-label={`Move ${t} up`}
                disabled={atStart}
                onClick={() => step(-1)}
              >
                <ChevronUp className="size-3.5" aria-hidden />
              </button>
              <button
                type="button"
                className="ed-icon"
                aria-label={`Move ${t} down`}
                disabled={atEnd}
                onClick={() => step(1)}
              >
                <ChevronDown className="size-3.5" aria-hidden />
              </button>
              {own ? (
                <button
                  type="button"
                  className="ed-icon"
                  aria-label={`Remove ${t}`}
                  onClick={() => remove(id)}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              ) : (
                <Tip tip="Reset this section: show it, keep all items, restore edited text">
                  <button
                    type="button"
                    className="ed-icon"
                    aria-label={`Reset ${t} to data`}
                    onClick={() => reset(id)}
                  >
                    <RotateCcw className="size-3.5" aria-hidden />
                  </button>
                </Tip>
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
      <p className="ed-help">
        Click a sentence on the page to change it; its x/n stays. Drag a section by its grip or use
        the arrows to reorder. Your draft is saved in this browser for this team, opponent and
        window.
      </p>
      {!ed.saved && (
        <p className="ed-overflow" role="alert">
          Your draft is not saved: this browser's storage is full or blocked. What you change stays
          on this page until you close it. Print or save the report before you leave.
        </p>
      )}
      {pages.map((p) => (
        <p key={p.name} className="ed-overflow" role="status">
          {p.name} runs about {p.mm} mm past one printed page, so the rest prints on another page.
          Hide an item or move a block to fix it.
        </p>
      ))}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{ announcements: sectionAnnouncements(titleOf), screenReaderInstructions }}
      >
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
          <Select
            label="After"
            value={after}
            any="End of the report"
            options={all.map((id) => ({ value: id, label: titleOf(id) }))}
            onChange={setAfter}
          />
        </label>
        <div className="ed-btns">
          <button type="button" className="ed-btn" onClick={() => add(ReportBlockKind.note)}>
            <Plus className="size-3.5" aria-hidden /> Note
          </button>
          <button type="button" className="ed-btn" onClick={() => add(ReportBlockKind.list)}>
            <Plus className="size-3.5" aria-hidden /> List of {poolLabel}
          </button>
          <button type="button" className="ed-btn" onClick={() => add(ReportBlockKind.check)}>
            <Plus className="size-3.5" aria-hidden /> Checklist
          </button>
          {hasMaps && (
            <button type="button" className="ed-btn" onClick={() => add(ReportBlockKind.map)}>
              <Plus className="size-3.5" aria-hidden /> Map
            </button>
          )}
          {board && (
            <button type="button" className="ed-btn" onClick={() => add(ReportBlockKind.board)}>
              <Plus className="size-3.5" aria-hidden /> {board.title}
            </button>
          )}
        </div>
      </section>
      <section aria-label="Templates">
        <h3 className="ed-h" tabIndex={-1} ref={heading}>
          Templates
        </h3>
        <p className="ed-help">
          A template keeps sections, order, own blocks and kept items, not edited text.
        </p>
        <form
          className="ed-line"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <input
            className="ed-field min-w-0 flex-1"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Template name"
            aria-label="Template name"
          />
          <button type="submit" className="ed-btn">
            Save current
          </button>
        </form>
        <ul>
          {templates.map((t) => (
            <li key={t.name} className="ed-row">
              <span className="ed-title">{t.name}</span>
              <button type="button" className="ed-btn" onClick={() => apply(t)}>
                Apply
              </button>
              <button
                type="button"
                className="ed-icon"
                aria-label={`Delete template ${t.name}`}
                onClick={() => removeTemplate(t)}
              >
                <Trash2 className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {applied && (
          <p className="ed-help">
            Template {applied} replaced your sections, notes and boards.{' '}
            <button
              type="button"
              className="ed-btn ed-undo"
              onClick={() => {
                undoApply()
                heading.current?.focus()
              }}
            >
              Undo
            </button>
          </p>
        )}
        {templates.length === 0 && <p className="ed-help">No template saved yet.</p>}
      </section>
      <button
        type="button"
        className="ed-btn"
        onClick={() => {
          if (
            confirm(
              'Reset all: sections, order, own blocks, kept items and edited text go back to the data version?',
            )
          )
            update(() => emptyDraft())
        }}
      >
        <RotateCcw className="size-3.5" aria-hidden /> Reset all
      </button>
    </aside>
  )
}
