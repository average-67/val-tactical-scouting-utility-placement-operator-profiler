import { closestCenter, DndContext, useDraggable, type DragEndEvent } from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { useContext, useState } from 'react'
import { capitalise } from '@/lib/text/format'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import { AddBlock, ResetAll, SectionGroup, Templates } from './panel-parts'
import { planSectionDrop } from './section-moves'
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
        spellCheck={false}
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
  const sensors = useDragSensors(sortableKeyboardCoordinates)
  const titleOf = (id: string) =>
    sections.find((s) => s.id === id)?.title ?? draft.own[id]?.title ?? id
  const all = [...order('cover'), ...order('later')]
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = String(active.id)
    const lists = { cover: order('cover'), later: order('later') }
    const plan = planSectionDrop(lists, {
      id,
      overId: over ? String(over.id) : undefined,
      own: id in draft.own,
      title: titleOf(id),
    })
    say(plan.say)
    const next = plan.lists
    if (next) update((d) => ({ ...d, ...next }))
  }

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
          <SectionGroup group="cover" heading="Cover page" titleOf={titleOf} />
          <SectionGroup group="later" heading="Later pages" titleOf={titleOf} />
        </SortableContext>
      </DndContext>
      <Tray label={poolLabel} hasMaps={hasMaps} />
      <AddBlock all={all} titleOf={titleOf} poolLabel={poolLabel} hasMaps={hasMaps} board={board} />
      <Templates game={game} />
      <ResetAll />
    </aside>
  )
}
