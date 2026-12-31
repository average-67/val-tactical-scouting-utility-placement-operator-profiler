import { useSortable } from '@dnd-kit/sortable'
import { Copy, GripVertical, RotateCcw, Trash2, X } from 'lucide-react'
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useContext,
  useRef,
  useState,
} from 'react'
import { Tip } from '@/components/shared/tips/hint'
import { copyOwnBlock, removeOwnBlock, resetSection, toggleHidden } from '@/lib/report/draft-ops'
import { clampSize, COLS } from '@/lib/report/report-store'
import { SHEET_MARKS } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { cn } from '@/lib/utils'
import { EditorCtx, OrderCtx, type Spot } from '@/components/report/editor/dnd'

const ICON = 'size-3.5'
export const newId = () => `own-${crypto.randomUUID().slice(0, 8)}`

type FrameProps = { id: string; title: string; size: number; children: ReactNode }

export function SectionFrame({ id, title, size, children }: FrameProps) {
  const ed = useContext(EditorCtx)!
  const { order } = useContext(OrderCtx)
  const { editing, draft, update, say } = ed
  const [live, setLive] = useState<number>()
  const el = useRef<HTMLDivElement | null>(null)
  const s = useSortable({
    id: `section:${id}`,
    data: { type: 'section', id, label: title } satisfies Spot,
    disabled: !editing,
  })
  const mark = SHEET_MARKS[id]
  const tone = mark && TONE[mark]
  const width = live ?? size
  const style = { '--w': width } as CSSProperties
  if (!editing)
    return (
      <div data-tone={tone} className="ed-sec" style={style}>
        {children}
      </div>
    )
  const own = !!draft.own[id]
  const setSize = (n: number) => {
    const next = clampSize(n)
    if (next === size) return
    update((d) => ({ ...d, size: { ...d.size, [id]: next } }))
    say(`${title}: ${next} of ${COLS} columns wide.`)
  }
  const colsAt = (e: PointerEvent) => {
    const box = el.current!.getBoundingClientRect()
    const sheet = el.current!.parentElement!.getBoundingClientRect()
    return clampSize(((e.clientX - box.left) / sheet.width) * COLS)
  }
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!by) return
    e.preventDefault()
    setSize(size + by)
  }
  return (
    <div
      ref={(n) => {
        el.current = n
        s.setNodeRef(n)
      }}
      data-tone={tone}
      style={style}
      className={cn(
        'ed-sec ed-on',
        s.isDragging && 'ed-dragging',
        s.isOver && !s.isDragging && 'ed-over',
      )}
    >
      <div className="ed-bar no-print" role="toolbar" aria-label={title}>
        <Tip tip={`Drag ${title}`}>
          <button
            type="button"
            ref={s.setActivatorNodeRef}
            className="ed-icon ed-handle"
            aria-label={`Drag ${title}`}
            {...s.attributes}
            {...s.listeners}
          >
            <GripVertical className={ICON} aria-hidden />
          </button>
        </Tip>
        <span className="flex-1" />
        {own ? (
          <Tip tip="Copy this block">
            <button
              type="button"
              className="ed-icon"
              aria-label={`Copy ${title}`}
              onClick={() => update((d) => copyOwnBlock(d, id, newId(), order))}
            >
              <Copy className={ICON} aria-hidden />
            </button>
          </Tip>
        ) : (
          <Tip
            tip={{ title: 'Back to the data', foot: ['Every item, order and text of this block'] }}
          >
            <button
              type="button"
              className="ed-icon"
              aria-label={`Reset ${title}`}
              onClick={() => update((d) => resetSection(d, id))}
            >
              <RotateCcw className={ICON} aria-hidden />
            </button>
          </Tip>
        )}
        <Tip
          tip={
            own
              ? 'Delete this block'
              : { title: 'Take off the sheet', foot: ['It waits in the panel'] }
          }
        >
          <button
            type="button"
            className="ed-icon"
            aria-label={own ? `Delete ${title}` : `Take ${title} off the sheet`}
            onClick={() => update((d) => (own ? removeOwnBlock(d, id) : toggleHidden(d, id)))}
          >
            {own ? <Trash2 className={ICON} aria-hidden /> : <X className={ICON} aria-hidden />}
          </button>
        </Tip>
      </div>
      {children}
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Width of ${title}`}
        aria-valuemin={2}
        aria-valuemax={COLS}
        aria-valuenow={width}
        aria-valuetext={`${width} of ${COLS} columns`}
        className="ed-edge no-print"
        onKeyDown={onKey}
        onPointerDown={(e) => {
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          setLive(size)
        }}
        onPointerMove={(e) => live !== undefined && setLive(colsAt(e))}
        onPointerUp={(e) => {
          if (live === undefined) return
          setSize(colsAt(e))
          setLive(undefined)
        }}
        onPointerCancel={() => setLive(undefined)}
      />
    </div>
  )
}
