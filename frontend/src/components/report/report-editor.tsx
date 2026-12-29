import './report-editor.css'
import { DndContext, DragOverlay, useDroppable } from '@dnd-kit/core'
import { SortableContext } from '@dnd-kit/sortable'
import { Pencil } from 'lucide-react'
import { type ReactNode, useContext } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { draftKey as makeDraftKey, COLS, useEditMode } from '@/lib/report/report-store'
import { cn } from '@/lib/utils'
import { Board } from './board'
import { MapDrop } from './map-drop'
import {
  collide,
  EditorCtx,
  keyboardSlots,
  OrderCtx,
  SectionCtx,
  spot,
  type BoardDef,
  type Entity,
  type MapChoice,
  type SectionDef,
  type Spot,
  announcements,
  screenReaderInstructions,
  useDragSensors,
} from './dnd'
import { OwnView } from './own-blocks'
import { Panel } from './panel'
import { SectionFrame } from './section-frame'
import { useEditor } from './use-editor'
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
        'inline-flex h-8 pointer-coarse:h-11 items-center gap-1.5 rounded-md border px-3 text-label border-input transition-colors hover:border-brand hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring',
        editing ? 'bg-secondary font-medium text-foreground' : 'bg-card text-foreground',
      )}
    >
      <Pencil className="size-3.5" aria-hidden />
      {editing ? 'Done editing' : 'Edit report'}
    </button>
  )
}

const still = () => null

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
  const { api, order, defs, said, moving, setMoving, add, onDragEnd } = useEditor({
    storeKey,
    sections,
    pool,
    poolLabel,
    maps,
    board,
  })
  const { editing } = api
  const sensors = useDragSensors(keyboardSlots)
  const icons = [...pool, ...(board?.entity ?? []), ...(board?.map ?? [])]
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
